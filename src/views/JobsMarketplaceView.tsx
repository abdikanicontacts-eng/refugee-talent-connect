import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Briefcase,
  Calendar,
  CheckCircle2,
  MapPin,
  Search,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { generateInterviewPrepRequest, matchJobsRequest } from '../lib/api';
import {
  clampString,
  db,
  handleFirestoreError,
  makeSafeDocId,
  OperationType,
} from '../lib/firebase';
import {
  MAX_LENGTHS,
  type InterviewItem,
  type JobApplicationItem,
  type JobPosting,
  type QualificationItem,
  type UserSkill,
} from '../types';

interface MatchInfo {
  matchPercentage: number;
  explanation: string;
  matchingSkills: string[];
  missingSkills: string[];
}

export const JobsMarketplaceView: React.FC = () => {
  const { firebaseUser, account, refugeeProfile } = useAuth();
  const [tab, setTab] = useState<'browse' | 'saved' | 'applications'>('browse');
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [savedJobIds, setSavedJobIds] = useState<Set<string>>(new Set());
  const [applications, setApplications] = useState<JobApplicationItem[]>([]);
  const [interviews, setInterviews] = useState<InterviewItem[]>([]);
  const [skills, setSkills] = useState<UserSkill[]>([]);
  const [qualifications, setQualifications] = useState<QualificationItem[]>([]);

  // Filters & Pagination
  const [searchTerm, setSearchTerm] = useState('');
  const [workModeFilter, setWorkModeFilter] = useState<'all' | 'remote' | 'hybrid' | 'onsite'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'full-time' | 'part-time' | 'contract' | 'internship'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'match'>('newest');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  // AI Job Matching
  const [matchesMap, setMatchesMap] = useState<Record<string, MatchInfo>>({});
  const [matchingLoading, setMatchingLoading] = useState(false);

  // Apply Modal
  const [applyJob, setApplyJob] = useState<JobPosting | null>(null);
  const [coverLetter, setCoverLetter] = useState('');
  const [cvConsent, setCvConsent] = useState(true);
  const [applying, setApplying] = useState(false);

  // AI Interview Prep Modal
  const [prepJob, setPrepJob] = useState<JobPosting | null>(null);
  const [prepLoading, setPrepLoading] = useState(false);
  const [prepResult, setPrepResult] = useState<{
    questions: Array<{ question: string; category: string; coachingTip: string }>;
    keyStrengthsToHighlight: string[];
    questionsToAskEmployer: string[];
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const [jobsSnap, savedSnap, appsSnap, intSnap, skillsSnap, qualSnap] = await Promise.all([
        getDocs(query(collection(db, 'jobs'), where('status', '==', 'published'))),
        getDocs(query(collection(db, 'savedJobs'), where('userId', '==', firebaseUser.uid))),
        getDocs(
          query(collection(db, 'jobApplications'), where('candidateId', '==', firebaseUser.uid))
        ),
        getDocs(query(collection(db, 'interviews'), where('candidateId', '==', firebaseUser.uid))),
        getDocs(query(collection(db, 'userSkills'), where('userId', '==', firebaseUser.uid))),
        getDocs(query(collection(db, 'qualifications'), where('userId', '==', firebaseUser.uid))),
      ]);

      setJobs(jobsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as JobPosting) })));
      setSavedJobIds(new Set(savedSnap.docs.map((d) => String(d.data().jobId))));
      setApplications(
        appsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as JobApplicationItem) }))
      );
      setInterviews(intSnap.docs.map((d) => ({ id: d.id, ...(d.data() as InterviewItem) })));
      setSkills(skillsSnap.docs.map((d) => d.data() as UserSkill));
      setQualifications(qualSnap.docs.map((d) => d.data() as QualificationItem));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'jobsMarketplace');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRunAiMatching = async () => {
    if (jobs.length === 0) return;
    setMatchingLoading(true);
    setErrorMsg('');
    try {
      const res = await matchJobsRequest({
        candidate: {
          headline: refugeeProfile?.headline || account?.fullName || 'Skilled Professional',
          skills: skills.map((s) => s.name),
          qualifications: qualifications.map((q) => q.title),
          experienceSummary: refugeeProfile?.summary || '',
          languages: [
            account?.preferredLanguage || 'English',
            ...skills.filter((s) => s.category === 'language').map((s) => s.name),
          ],
          location: account?.country || '',
          workModePreference: refugeeProfile?.workModePreference || 'any',
        },
        jobs: jobs.map((j) => ({
          id: j.id || '',
          title: j.title,
          companyName: j.companyName,
          requiredSkills: j.requiredSkills || [],
          qualifications: j.qualifications || '',
          experienceLevel: j.experienceLevel || '',
          location: j.location,
          workMode: j.workMode,
          employmentType: j.employmentType,
        })),
      });

      const nextMap: Record<string, MatchInfo> = {};
      res.matches.forEach((m) => {
        nextMap[m.jobId] = {
          matchPercentage: m.matchPercentage,
          explanation: m.explanation,
          matchingSkills: m.matchingSkills || [],
          missingSkills: m.missingSkills || [],
        };
      });
      setMatchesMap(nextMap);
      setSortBy('match');
      setFeedback('AI Job Matching updated based strictly on skills, qualifications, and preferences.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI job matching failed');
    } finally {
      setMatchingLoading(false);
    }
  };

  const handleToggleSave = async (jobId: string) => {
    if (!firebaseUser || !jobId) return;
    const savedId = makeSafeDocId(firebaseUser.uid, jobId);
    try {
      if (savedJobIds.has(jobId)) {
        await deleteDoc(doc(db, 'savedJobs', savedId));
        setSavedJobIds((prev) => {
          const next = new Set(prev);
          next.delete(jobId);
          return next;
        });
      } else {
        await setDoc(doc(db, 'savedJobs', savedId), {
          userId: firebaseUser.uid,
          jobId,
          createdAt: serverTimestamp(),
        });
        setSavedJobIds((prev) => new Set(prev).add(jobId));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `savedJobs/${savedId}`);
    }
  };

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !account || !applyJob?.id) return;
    if (!cvConsent) {
      setErrorMsg('You must explicitly consent to sharing your profile/CV with this employer.');
      return;
    }
    setApplying(true);
    setErrorMsg('');
    try {
      const appId = makeSafeDocId(applyJob.id, firebaseUser.uid);
      await setDoc(doc(db, 'jobApplications', appId), {
        jobId: applyJob.id,
        employerId: applyJob.employerId,
        candidateId: firebaseUser.uid,
        candidateName: clampString(account.fullName, MAX_LENGTHS.fullName),
        jobTitle: clampString(applyJob.title, MAX_LENGTHS.jobTitle),
        companyName: clampString(applyJob.companyName, MAX_LENGTHS.companyName),
        coverLetter: clampString(coverLetter, MAX_LENGTHS.coverLetter),
        cvSharedWithEmployer: true,
        cvFileRef: refugeeProfile?.cvFileRef || '',
        status: 'Submitted',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'notifications'), {
        userId: applyJob.employerId,
        type: 'application_update',
        title: `New application for ${applyJob.title}`,
        body: `${account.fullName} submitted an application.`,
        isRead: false,
        createdAt: serverTimestamp(),
      });

      setApplyJob(null);
      setCoverLetter('');
      setFeedback(`Application submitted for ${applyJob.title}.`);
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'jobApplications');
    } finally {
      setApplying(false);
    }
  };

  const handleWithdraw = async (appId?: string) => {
    if (!appId) return;
    try {
      await updateDoc(doc(db, 'jobApplications', appId), {
        status: 'Withdrawn',
        updatedAt: serverTimestamp(),
      });
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `jobApplications/${appId}`);
    }
  };

  const handleOpenInterviewPrep = async (job: JobPosting) => {
    setPrepJob(job);
    setPrepLoading(true);
    setPrepResult(null);
    try {
      const res = await generateInterviewPrepRequest({
        jobTitle: job.title,
        jobDescription: job.description,
        candidateSummary: refugeeProfile?.summary || '',
        skills: skills.map((s) => s.name),
      });
      setPrepResult(res.prep);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate interview prep');
      setPrepJob(null);
    } finally {
      setPrepLoading(false);
    }
  };

  const filteredJobs = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    const list = jobs
      .filter((job) => {
        if (tab === 'saved' && (!job.id || !savedJobIds.has(job.id))) return false;
        if (workModeFilter !== 'all' && job.workMode !== workModeFilter) return false;
        if (typeFilter !== 'all' && job.employmentType !== typeFilter) return false;
        if (q) {
          const hay = `${job.title} ${job.companyName} ${job.location} ${(job.requiredSkills || []).join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .slice();

    if (sortBy === 'match') {
      list.sort(
        (a, b) =>
          (matchesMap[b.id || '']?.matchPercentage ?? -1) -
          (matchesMap[a.id || '']?.matchPercentage ?? -1)
      );
    }
    return list;
  }, [jobs, tab, savedJobIds, workModeFilter, typeFilter, searchTerm, sortBy, matchesMap]);

  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / pageSize));
  const pagedJobs = filteredJobs.slice((page - 1) * pageSize, page * pageSize);

  const appliedJobIds = useMemo(
    () => new Set(applications.map((a) => a.jobId)),
    [applications]
  );

  return (
    <div className="space-y-6">
      {/* Header & Segmented Tabs */}
      <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#071B49] dark:text-white">
              Job Marketplace &amp; AI Matching
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
              Verified employer vacancies matched transparently on skills, qualifications, and work
              preferences.
            </p>
          </div>
          <button
            type="button"
            disabled={matchingLoading || jobs.length === 0}
            onClick={() => void handleRunAiMatching()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#071B49] dark:bg-[#168BFF] text-white text-xs sm:text-sm font-semibold hover:opacity-90 cursor-pointer disabled:opacity-60 shrink-0 min-h-[44px]"
          >
            <Sparkles className="w-4 h-4 text-[#E8C66A]" />
            {matchingLoading ? 'Matching...' : 'Run AI Job Matching'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 p-1 bg-[#F5F7FA] dark:bg-[#040E27] rounded-xl w-fit">
          <button
            type="button"
            onClick={() => {
              setTab('browse');
              setPage(1);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'browse'
                ? 'bg-white dark:bg-[#123C94] text-[#071B49] dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Browse Jobs ({jobs.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('saved');
              setPage(1);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'saved'
                ? 'bg-white dark:bg-[#123C94] text-[#071B49] dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Saved ({savedJobIds.size})
          </button>
          <button
            type="button"
            onClick={() => setTab('applications')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'applications'
                ? 'bg-white dark:bg-[#123C94] text-[#071B49] dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            My Applications ({applications.length})
          </button>
        </div>
      </section>

      {feedback && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3.5 text-sm text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-3.5 text-sm text-red-700 dark:text-red-200">
          {errorMsg}
        </div>
      )}

      {tab !== 'applications' ? (
        <>
          {/* Filter Controls */}
          <div className="grid sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                placeholder="Search title, company, skill, or city..."
                className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#071B49] pl-10 pr-3.5 py-2.5 text-sm"
              />
            </div>
            <select
              value={workModeFilter}
              onChange={(e) =>
                setWorkModeFilter(e.target.value as 'all' | 'remote' | 'hybrid' | 'onsite')
              }
              className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#071B49] px-3 py-2.5 text-sm"
            >
              <option value="all">All Work Modes</option>
              <option value="remote">Remote</option>
              <option value="hybrid">Hybrid</option>
              <option value="onsite">On-site</option>
            </select>
            <select
              value={typeFilter}
              onChange={(e) =>
                setTypeFilter(
                  e.target.value as 'all' | 'full-time' | 'part-time' | 'contract' | 'internship'
                )
              }
              className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#071B49] px-3 py-2.5 text-sm"
            >
              <option value="all">All Employment Types</option>
              <option value="full-time">Full-time</option>
              <option value="part-time">Part-time</option>
              <option value="contract">Contract</option>
              <option value="internship">Internship</option>
            </select>
          </div>

          {loading ? (
            <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-8 text-center text-sm text-slate-500">
              Loading verified job vacancies...
            </div>
          ) : pagedJobs.length === 0 ? (
            <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-8 text-center">
              <Briefcase className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-[#17233B] dark:text-white">
                No published vacancies match your filters
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
                Verified employers publish live vacancies here. Try clearing your filters or check
                back shortly.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {pagedJobs.map((job) => {
                const match = job.id ? matchesMap[job.id] : undefined;
                const isSaved = job.id ? savedJobIds.has(job.id) : false;
                const alreadyApplied = job.id ? appliedJobIds.has(job.id) : false;

                return (
                  <article
                    key={job.id}
                    className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="space-y-2 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-300">
                          <span className="font-semibold text-[#123C94] dark:text-[#8DEBFF]">
                            {job.companyName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" />
                            {job.location}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{job.workMode}</span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{job.employmentType}</span>
                          {job.salaryRange && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{job.salaryRange}</span>
                            </>
                          )}
                        </div>

                        <h2 className="font-display text-lg font-bold text-[#071B49] dark:text-white">
                          {job.title}
                        </h2>
                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                          {job.description}
                        </p>

                        <p className="text-xs text-slate-500 dark:text-slate-300">
                          Required skills: {(job.requiredSkills || []).join(' · ') || 'General'} ·
                          Deadline: <span className="font-mono tabular-nums">{job.deadline}</span>
                        </p>

                        {match && (
                          <div className="mt-3 p-3.5 rounded-xl bg-[#F5F7FA] dark:bg-[#040E27] border border-slate-200 dark:border-[#123C94] text-xs space-y-1">
                            <p className="font-bold text-[#168BFF] font-mono tabular-nums">
                              {match.matchPercentage}% AI Match
                            </p>
                            <p className="text-slate-700 dark:text-slate-200">{match.explanation}</p>
                            {match.matchingSkills.length > 0 && (
                              <p className="text-emerald-700 dark:text-emerald-300">
                                Matching skills: {match.matchingSkills.join(', ')}
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap lg:flex-col gap-2 shrink-0">
                        {alreadyApplied ? (
                          <span className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                            Applied
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setApplyJob(job)}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#168BFF] text-white text-xs font-semibold hover:bg-[#123C94] cursor-pointer min-h-[44px]"
                          >
                            <Send className="w-3.5 h-3.5" />
                            Apply Now
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => job.id && void handleToggleSave(job.id)}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-[#123C94] text-xs font-semibold hover:bg-slate-50 dark:hover:bg-[#123C94]/40 cursor-pointer min-h-[44px]"
                        >
                          <Bookmark className="w-3.5 h-3.5" />
                          {isSaved ? 'Saved' : 'Save'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleOpenInterviewPrep(job)}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-[#123C94] text-xs font-semibold hover:bg-slate-50 dark:hover:bg-[#123C94]/40 cursor-pointer min-h-[44px]"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-[#E8C66A]" />
                          Interview Prep
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}

              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-2 text-xs">
                  <span className="text-slate-500 font-mono tabular-nums">
                    Page {page} of {totalPages}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#123C94] disabled:opacity-50 cursor-pointer"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#123C94] disabled:opacity-50 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-6">
          {/* Scheduled Interviews */}
          {interviews.length > 0 && (
            <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
              <h2 className="font-display text-base font-bold mb-3 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#168BFF]" />
                Scheduled Interviews
              </h2>
              <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
                {interviews.map((iv) => (
                  <div key={iv.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                    <div>
                      <p className="font-semibold">
                        Interview · <span className="font-mono tabular-nums">{iv.scheduledAt}</span>
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-300">
                        Status: {iv.status} {iv.notes ? `· ${iv.notes}` : ''}
                      </p>
                    </div>
                    {iv.meetingLink && (
                      <a
                        href={iv.meetingLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-[#168BFF] hover:underline"
                      >
                        Open Meeting Link
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Application Tracker */}
          <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
            <h2 className="font-display text-base font-bold mb-4">Application Tracking</h2>
            {applications.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-300">
                You have not applied to any vacancies yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
                {applications.map((app) => (
                  <div
                    key={app.id}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#071B49] dark:text-white">
                        {app.jobTitle}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-300">
                        {app.companyName} · Status: <strong>{app.status}</strong>
                      </p>
                    </div>
                    {['Submitted', 'Under Review', 'Shortlisted', 'Interview Scheduled'].includes(
                      app.status
                    ) && (
                      <button
                        type="button"
                        onClick={() => void handleWithdraw(app.id)}
                        className="px-3.5 py-2 rounded-xl border border-red-300 text-red-600 text-xs font-semibold hover:bg-red-50 cursor-pointer w-fit"
                      >
                        Withdraw Application
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Apply Modal */}
      {applyJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-lg font-bold">Apply for {applyJob.title}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-300">{applyJob.companyName}</p>
              </div>
              <button
                type="button"
                onClick={() => setApplyJob(null)}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-[#123C94]/40 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleApplySubmit(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Cover Letter</label>
                <textarea
                  rows={5}
                  required
                  value={coverLetter}
                  onChange={(e) => setCoverLetter(e.target.value)}
                  placeholder="Highlight your relevant experience, transferable skills, and motivation for this role..."
                  className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="text-xs text-slate-600 dark:text-slate-300 bg-[#F5F7FA] dark:bg-[#040E27] p-3 rounded-xl">
                Attached Private CV:{' '}
                <strong>{refugeeProfile?.cvFileName || 'Profile summary only (no CV uploaded)'}</strong>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cvConsent}
                  onChange={(e) => setCvConsent(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I explicitly consent to sharing my professional profile and attached CV with{' '}
                  <strong>{applyJob.companyName}</strong> for this application.
                </span>
              </label>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setApplyJob(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-[#123C94] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={applying}
                  className="px-5 py-2.5 rounded-xl bg-[#168BFF] text-white text-xs font-semibold hover:bg-[#123C94] cursor-pointer disabled:opacity-60"
                >
                  {applying ? 'Submitting...' : 'Submit Application'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* AI Interview Prep Modal */}
      {prepJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 shadow-xl my-8">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-lg font-bold">
                  AI Interview Coach: {prepJob.title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-300">{prepJob.companyName}</p>
              </div>
              <button
                type="button"
                onClick={() => setPrepJob(null)}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-[#123C94]/40 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {prepLoading ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                Preparing tailored interview questions and STAR coaching...
              </p>
            ) : prepResult ? (
              <div className="space-y-5 text-sm">
                <div>
                  <h3 className="font-bold text-xs text-[#168BFF] mb-2">
                    Key Strengths to Highlight
                  </h3>
                  <ul className="list-disc pl-5 text-xs space-y-1">
                    {prepResult.keyStrengthsToHighlight.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
                  {prepResult.questions.map((q, i) => (
                    <div key={i} className="py-3">
                      <p className="text-xs font-semibold text-[#168BFF]">{q.category}</p>
                      <p className="font-semibold mt-0.5">{q.question}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                        {q.coachingTip}
                      </p>
                    </div>
                  ))}
                </div>
                <div>
                  <h3 className="font-bold text-xs text-[#168BFF] mb-2">
                    Questions You Can Ask the Employer
                  </h3>
                  <ul className="list-disc pl-5 text-xs space-y-1">
                    {prepResult.questionsToAskEmployer.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};
