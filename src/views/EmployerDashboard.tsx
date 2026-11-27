import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Download,
  MessageSquare,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { fetchPrivateFileBlobUrl } from '../lib/api';
import {
  clampString,
  clampStringList,
  db,
  handleFirestoreError,
  makeSafeDocId,
  OperationType,
} from '../lib/firebase';
import type {
  ApplicationStatus,
  EmployerProfile,
  EmployerVerificationItem,
  InterviewItem,
  JobApplicationItem,
  JobPosting,
  RefugeeProfile,
} from '../types';

interface PublicCandidateRow {
  userId: string;
  displayName: string;
  headline: string;
  country: string;
  preferredLanguage: string;
  skillsSummary: string[];
  languages: string[];
  workModePreference?: string;
  availability?: string;
  targetRoles?: string[];
}

export const EmployerDashboard: React.FC<{
  mode: 'home' | 'jobs' | 'candidates';
  onStartChat: (recipientId: string, recipientName: string) => void;
}> = ({ mode, onStartChat }) => {
  const { firebaseUser, account, employerProfile, isAdmin, reloadAccountData } = useAuth();

  // Company profile form state
  const [companyName, setCompanyName] = useState(employerProfile?.companyName || '');
  const [industry, setIndustry] = useState(employerProfile?.industry || '');
  const [companySize, setCompanySize] = useState(employerProfile?.companySize || '1-50');
  const [country, setCountry] = useState(employerProfile?.country || account?.country || 'Germany');
  const [website, setWebsite] = useState(employerProfile?.website || '');
  const [registrationNumber, setRegistrationNumber] = useState(
    employerProfile?.registrationNumber || ''
  );
  const [description, setDescription] = useState(employerProfile?.description || '');
  const [verificationRecord, setVerificationRecord] = useState<EmployerVerificationItem | null>(
    null
  );

  // Jobs, applications, interviews, candidates
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [applications, setApplications] = useState<JobApplicationItem[]>([]);
  const [interviews, setInterviews] = useState<InterviewItem[]>([]);
  const [candidates, setCandidates] = useState<PublicCandidateRow[]>([]);

  // Job form
  const [showJobForm, setShowJobForm] = useState(false);
  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [jobTitle, setJobTitle] = useState('');
  const [jobDesc, setJobDesc] = useState('');
  const [requiredSkillsInput, setRequiredSkillsInput] = useState('');
  const [qualifications, setQualifications] = useState('');
  const [experienceLevel, setExperienceLevel] = useState('Mid-level (2–5 years)');
  const [salaryRange, setSalaryRange] = useState('');
  const [jobLocation, setJobLocation] = useState(account?.country || 'Remote / Europe');
  const [workMode, setWorkMode] = useState<'remote' | 'hybrid' | 'onsite'>('remote');
  const [employmentType, setEmploymentType] = useState<
    'full-time' | 'part-time' | 'contract' | 'internship'
  >('full-time');
  const [deadline, setDeadline] = useState(() => {
    const d = new Date(Date.now() + 30 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [jobStatus, setJobStatus] = useState<'draft' | 'published' | 'closed'>('draft');

  // Interview scheduling modal
  const [interviewTarget, setInterviewTarget] = useState<JobApplicationItem | null>(null);
  const [scheduledAt, setScheduledAt] = useState('');
  const [meetingLink, setMeetingLink] = useState('');
  const [interviewNotes, setInterviewNotes] = useState('');

  // Filters
  const [candidateSearch, setCandidateSearch] = useState('');
  const [appFilterStatus, setAppFilterStatus] = useState<string>('all');

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (employerProfile) {
      setCompanyName(employerProfile.companyName || '');
      setIndustry(employerProfile.industry || '');
      setCompanySize(employerProfile.companySize || '1-50');
      setCountry(employerProfile.country || 'Germany');
      setWebsite(employerProfile.website || '');
      setRegistrationNumber(employerProfile.registrationNumber || '');
      setDescription(employerProfile.description || '');
    }
  }, [employerProfile]);

  const isVerifiedEmployer = isAdmin || employerProfile?.verificationStatus === 'verified';

  const loadEmployerData = useCallback(async () => {
    if (!firebaseUser) return;
    try {
      const [verifSnap, jobsSnap, appsSnap, intSnap] = await Promise.all([
        getDoc(doc(db, 'employerVerifications', firebaseUser.uid)).catch(() => null),
        getDocs(query(collection(db, 'jobs'), where('employerId', '==', firebaseUser.uid))),
        getDocs(
          query(collection(db, 'jobApplications'), where('employerId', '==', firebaseUser.uid))
        ),
        getDocs(query(collection(db, 'interviews'), where('employerId', '==', firebaseUser.uid))),
      ]);

      if (verifSnap && verifSnap.exists()) {
        setVerificationRecord({
          id: verifSnap.id,
          ...(verifSnap.data() as EmployerVerificationItem),
        });
      }

      setJobs(jobsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as JobPosting) })));

      const appList = appsSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as JobApplicationItem) }))
        .sort((a, b) => {
          const tA = (a.createdAt as { seconds?: number })?.seconds || 0;
          const tB = (b.createdAt as { seconds?: number })?.seconds || 0;
          return tB - tA;
        });
      setApplications(appList);

      setInterviews(intSnap.docs.map((d) => ({ id: d.id, ...(d.data() as InterviewItem) })));

      // Discover consenting talent profiles
      const [publicSnap, refugeeSnap] = await Promise.all([
        getDocs(query(collection(db, 'profiles'), where('isPublic', '==', true))).catch(() => null),
        getDocs(
          query(collection(db, 'refugeeProfiles'), where('allowEmployerDiscovery', '==', true))
        ).catch(() => null),
      ]);

      const publicByUid = new Map<string, Record<string, unknown>>();
      publicSnap?.docs.forEach((d) => {
        const data = d.data();
        if (data.role === 'refugee') {
          publicByUid.set(d.id, data);
        }
      });

      const mergedCandidates: PublicCandidateRow[] = [];
      refugeeSnap?.docs.forEach((d) => {
        const ref = d.data() as RefugeeProfile;
        const pub = publicByUid.get(d.id);
        mergedCandidates.push({
          userId: d.id,
          displayName: String(pub?.displayName || 'Talent Candidate'),
          headline: ref.headline || String(pub?.headline || 'Skilled Professional'),
          country: String(pub?.country || 'International'),
          preferredLanguage: String(pub?.preferredLanguage || 'English'),
          skillsSummary: Array.isArray(pub?.skillsSummary)
            ? (pub?.skillsSummary as string[])
            : [],
          languages: Array.isArray(pub?.languages) ? (pub?.languages as string[]) : [],
          workModePreference: ref.workModePreference,
          availability: ref.availability,
          targetRoles: ref.targetRoles || [],
        });
      });
      setCandidates(mergedCandidates);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'employerDashboard');
    }
  }, [firebaseUser]);

  useEffect(() => {
    void loadEmployerData();
  }, [loadEmployerData]);

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setErrorMsg('');
    setFeedback('');
    setSaving(true);
    try {
      const safeName = clampString(companyName, 160);
      const payload: EmployerProfile = {
        userId: firebaseUser.uid,
        companyName: safeName,
        industry: clampString(industry, 100),
        companySize: clampString(companySize, 60),
        country: clampString(country, 100),
        website: clampString(website, 300),
        registrationNumber: clampString(registrationNumber, 100),
        description: clampString(description, 3000),
        verificationStatus: employerProfile?.verificationStatus || 'pending',
        updatedAt: serverTimestamp(),
      };

      if (employerProfile) {
        await updateDoc(doc(db, 'employerProfiles', firebaseUser.uid), {
          companyName: payload.companyName,
          industry: payload.industry,
          companySize: payload.companySize,
          country: payload.country,
          website: payload.website,
          registrationNumber: payload.registrationNumber,
          description: payload.description,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'employerProfiles', firebaseUser.uid), payload);
      }

      if (!verificationRecord) {
        await setDoc(doc(db, 'employerVerifications', firebaseUser.uid), {
          employerId: firebaseUser.uid,
          companyName: safeName,
          registrationNumber: clampString(registrationNumber, 100),
          website: clampString(website, 300),
          status: 'pending',
          reviewerNotes: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await updateDoc(doc(db, 'profiles', firebaseUser.uid), {
        headline: safeName,
        country: clampString(country, 100),
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);

      await reloadAccountData();
      await loadEmployerData();
      setFeedback('Company profile saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save company profile');
    } finally {
      setSaving(false);
    }
  };

  const resetJobForm = () => {
    setEditingJobId(null);
    setJobTitle('');
    setJobDesc('');
    setRequiredSkillsInput('');
    setQualifications('');
    setExperienceLevel('Mid-level (2–5 years)');
    setSalaryRange('');
    setJobLocation(country || 'Remote');
    setWorkMode('remote');
    setEmploymentType('full-time');
    setJobStatus(isVerifiedEmployer ? 'published' : 'draft');
    setShowJobForm(false);
  };

  const startEditJob = (job: JobPosting) => {
    setEditingJobId(job.id || null);
    setJobTitle(job.title);
    setJobDesc(job.description);
    setRequiredSkillsInput((job.requiredSkills || []).join(', '));
    setQualifications(job.qualifications || '');
    setExperienceLevel(job.experienceLevel || '');
    setSalaryRange(job.salaryRange || '');
    setJobLocation(job.location);
    setWorkMode(job.workMode);
    setEmploymentType(job.employmentType);
    setDeadline(job.deadline);
    setJobStatus(job.status);
    setShowJobForm(true);
  };

  const handleSaveJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setErrorMsg('');
    setFeedback('');

    if (jobDesc.trim().length < 20) {
      setErrorMsg('Job description must be at least 20 characters.');
      return;
    }

    const effectiveStatus = !isVerifiedEmployer && jobStatus === 'published' ? 'draft' : jobStatus;
    const safeCompany = clampString(
      employerProfile?.companyName || companyName || account?.fullName || 'Partner Employer',
      160
    );

    setSaving(true);
    try {
      const skills = clampStringList(requiredSkillsInput.split(','), 25);
      if (editingJobId) {
        await updateDoc(doc(db, 'jobs', editingJobId), {
          companyName: safeCompany,
          title: clampString(jobTitle, 160),
          description: clampString(jobDesc, 6000),
          requiredSkills: skills,
          qualifications: clampString(qualifications, 1500),
          experienceLevel: clampString(experienceLevel, 100),
          salaryRange: clampString(salaryRange, 100),
          location: clampString(jobLocation, 120),
          workMode,
          employmentType,
          deadline: clampString(deadline, 40),
          status: effectiveStatus,
          updatedAt: serverTimestamp(),
        });
        setFeedback('Job posting updated.');
      } else {
        await addDoc(collection(db, 'jobs'), {
          employerId: firebaseUser.uid,
          companyName: safeCompany,
          title: clampString(jobTitle, 160),
          description: clampString(jobDesc, 6000),
          requiredSkills: skills,
          qualifications: clampString(qualifications, 1500),
          experienceLevel: clampString(experienceLevel, 100),
          salaryRange: clampString(salaryRange, 100),
          location: clampString(jobLocation, 120),
          workMode,
          employmentType,
          deadline: clampString(deadline, 40),
          status: effectiveStatus,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setFeedback(
          effectiveStatus === 'draft' && !isVerifiedEmployer
            ? 'Job saved as draft. Public publishing unlocks automatically once an administrator verifies your company.'
            : 'Job posting saved.'
        );
      }

      resetJobForm();
      await loadEmployerData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save job posting');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteJob = async (jobId: string) => {
    try {
      await deleteDoc(doc(db, 'jobs', jobId));
      setFeedback('Job posting removed.');
      await loadEmployerData();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `jobs/${jobId}`);
    }
  };

  const handleUpdateApplicationStatus = async (
    app: JobApplicationItem,
    nextStatus: ApplicationStatus
  ) => {
    if (!app.id) return;
    try {
      await updateDoc(doc(db, 'jobApplications', app.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await addDoc(collection(db, 'notifications'), {
        userId: app.candidateId,
        type: 'application_update',
        title: `Application update: ${app.jobTitle}`,
        body: `${app.companyName} updated your application status to ${nextStatus}.`,
        isRead: false,
        createdAt: serverTimestamp(),
      });
      setFeedback(`Updated ${app.candidateName} to ${nextStatus}.`);
      await loadEmployerData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `jobApplications/${app.id}`);
    }
  };

  const handleScheduleInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !interviewTarget?.id) return;
    setErrorMsg('');
    setSaving(true);
    try {
      await addDoc(collection(db, 'interviews'), {
        applicationId: interviewTarget.id,
        jobId: interviewTarget.jobId,
        employerId: firebaseUser.uid,
        candidateId: interviewTarget.candidateId,
        scheduledAt: clampString(scheduledAt, 60),
        meetingLink: clampString(meetingLink, 300),
        notes: clampString(interviewNotes, 1000),
        status: 'scheduled',
        createdAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'jobApplications', interviewTarget.id), {
        status: 'Interview Scheduled',
        updatedAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'notifications'), {
        userId: interviewTarget.candidateId,
        type: 'interview_invite',
        title: `Interview invitation: ${interviewTarget.jobTitle}`,
        body: `${interviewTarget.companyName} scheduled an interview for ${scheduledAt}.`,
        isRead: false,
        createdAt: serverTimestamp(),
      });

      await setDoc(
        doc(db, 'auditLogs', makeSafeDocId('int', firebaseUser.uid, String(Date.now()))),
        {
          actorId: firebaseUser.uid,
          action: 'interview_scheduled',
          targetCollection: 'interviews',
          targetId: interviewTarget.id,
          details: `Scheduled interview for ${interviewTarget.jobTitle}`,
          createdAt: serverTimestamp(),
        }
      );

      setInterviewTarget(null);
      setScheduledAt('');
      setMeetingLink('');
      setInterviewNotes('');
      setFeedback('Interview scheduled and candidate notified.');
      await loadEmployerData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to schedule interview');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadCandidateCv = async (app: JobApplicationItem) => {
    if (!app.cvFileRef || !app.id) return;
    setErrorMsg('');
    try {
      const blobUrl = await fetchPrivateFileBlobUrl(app.cvFileRef, app.id);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = `${app.candidateName.replace(/\s+/g, '_')}_CV`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to retrieve shared CV');
    }
  };

  const filteredCandidates = useMemo(() => {
    const q = candidateSearch.toLowerCase().trim();
    if (!q) return candidates;
    return candidates.filter((c) =>
      `${c.displayName} ${c.headline} ${c.country} ${c.skillsSummary.join(' ')} ${(
        c.targetRoles || []
      ).join(' ')}`
        .toLowerCase()
        .includes(q)
    );
  }, [candidates, candidateSearch]);

  const filteredApplications = useMemo(() => {
    if (appFilterStatus === 'all') return applications;
    return applications.filter((a) => a.status === appFilterStatus);
  }, [applications, appFilterStatus]);

  const metrics = useMemo(() => {
    const publishedCount = jobs.filter((j) => j.status === 'published').length;
    const activeApps = applications.filter(
      (a) => a.status !== 'Withdrawn' && a.status !== 'Rejected'
    ).length;
    const hiredCount = applications.filter((a) => a.status === 'Accepted').length;
    return { publishedCount, activeApps, hiredCount, interviewCount: interviews.length };
  }, [jobs, applications, interviews]);

  return (
    <div className="space-y-6">
      {/* Verification Status Banner */}
      <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#168BFF] dark:text-[#8DEBFF] mb-1">
              <Building2 className="w-4 h-4" />
              <span>Employer Recruitment Workspace</span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#071B49] dark:text-white">
              {employerProfile?.companyName || account?.fullName}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
              {employerProfile?.industry || 'Complete company profile'} ·{' '}
              {employerProfile?.country || account?.country} · Verification:{' '}
              <span className="font-semibold capitalize text-[#168BFF]">
                {isAdmin ? 'verified' : employerProfile?.verificationStatus || 'pending'}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-4 text-center">
            <div className="px-4 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#040E27] border border-slate-200 dark:border-[#123C94]">
              <p className="font-mono text-lg font-bold tabular-nums text-[#071B49] dark:text-white">
                {metrics.publishedCount}
              </p>
              <p className="text-[11px] text-slate-500">Live Roles</p>
            </div>
            <div className="px-4 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#040E27] border border-slate-200 dark:border-[#123C94]">
              <p className="font-mono text-lg font-bold tabular-nums text-[#071B49] dark:text-white">
                {metrics.activeApps}
              </p>
              <p className="text-[11px] text-slate-500">Active Applicants</p>
            </div>
            <div className="px-4 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#040E27] border border-slate-200 dark:border-[#123C94]">
              <p className="font-mono text-lg font-bold tabular-nums text-[#071B49] dark:text-white">
                {metrics.interviewCount}
              </p>
              <p className="text-[11px] text-slate-500">Interviews</p>
            </div>
          </div>
        </div>

        {!isVerifiedEmployer && (
          <div className="mt-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Pending Employer Verification</p>
              <p className="mt-0.5">
                To protect candidates from fraudulent listings, only administrator-verified employers
                can publish live jobs. You can save job drafts and complete your registration details
                below while awaiting review.
              </p>
            </div>
          </div>
        )}
      </section>

      {feedback && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3.5 text-sm text-emerald-800 dark:text-emerald-200">
          {feedback}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-3.5 text-sm text-red-700 dark:text-red-200">
          {errorMsg}
        </div>
      )}

      {/* Company Profile Form (Home mode) */}
      {mode === 'home' && (
        <form
          onSubmit={(e) => void handleSaveCompany(e)}
          className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-[#071B49] dark:text-white">
              Company Profile &amp; Verification Details
            </h2>
            {verificationRecord?.reviewerNotes && (
              <span className="text-xs text-slate-500 dark:text-slate-300">
                Reviewer note: {verificationRecord.reviewerNotes}
              </span>
            )}
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Registered Company Name</label>
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Industry</label>
              <input
                type="text"
                required
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Country</label>
              <input
                type="text"
                required
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Company Size</label>
              <select
                value={companySize}
                onChange={(e) => setCompanySize(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3 py-2.5 text-sm"
              >
                <option value="1-50">1–50</option>
                <option value="51-200">51–200</option>
                <option value="201-1000">201–1,000</option>
                <option value="1000+">1,000+</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Official Website</label>
              <input
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://company.org"
                className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Registration / Tax ID</label>
              <input
                type="text"
                value={registrationNumber}
                onChange={(e) => setRegistrationNumber(e.target.value)}
                placeholder="Business ID"
                className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Company Mission &amp; Inclusive Hiring Practices</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe your organization, onboarding support, and teams..."
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-[#168BFF] text-white text-xs font-semibold hover:bg-[#123C94] cursor-pointer disabled:opacity-60 min-h-[44px]"
          >
            {saving ? 'Saving...' : 'Save Company Profile'}
          </button>
        </form>
      )}

      {/* Job Postings Section */}
      {(mode === 'home' || mode === 'jobs') && (
        <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#071B49] dark:text-white flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-[#168BFF]" />
                Job Postings ({jobs.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-300">
                Create transparent vacancies with clear skills, salary range, and deadlines.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                resetJobForm();
                setShowJobForm(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#071B49] dark:bg-[#168BFF] text-white text-xs font-semibold hover:bg-[#123C94] cursor-pointer min-h-[44px]"
            >
              <Plus className="w-4 h-4" />
              Post New Job
            </button>
          </div>

          {showJobForm && (
            <form
              onSubmit={(e) => void handleSaveJob(e)}
              className="rounded-2xl bg-[#F5F7FA] dark:bg-[#040E27] border border-slate-200 dark:border-[#123C94] p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold">
                  {editingJobId ? 'Edit Job Posting' : 'New Job Posting'}
                </h3>
                <button
                  type="button"
                  onClick={resetJobForm}
                  className="text-xs text-slate-500 hover:text-[#168BFF] cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="Role Title (e.g. Full-Stack TypeScript Engineer)"
                  className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#071B49] px-3.5 py-2.5 text-sm"
                />
                <input
                  type="text"
                  required
                  value={jobLocation}
                  onChange={(e) => setJobLocation(e.target.value)}
                  placeholder="Location (e.g. Berlin, Germany or Remote)"
                  className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#071B49] px-3.5 py-2.5 text-sm"
                />
              </div>

              <textarea
                rows={4}
                required
                minLength={20}
                value={jobDesc}
                onChange={(e) => setJobDesc(e.target.value)}
                placeholder="Role responsibilities, team structure, and support offered (min 20 chars)..."
                className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#071B49] px-3.5 py-2.5 text-sm"
              />

              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={requiredSkillsInput}
                  onChange={(e) => setRequiredSkillsInput(e.target.value)}
                  placeholder="Required skills (comma-separated, e.g. React, SQL, English)"
                  className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#071B49] px-3.5 py-2.5 text-sm"
                />
                <input
                  type="text"
                  value={qualifications}
                  onChange={(e) => setQualifications(e.target.value)}
                  placeholder="Qualifications or practical experience equivalent"
                  className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#071B49] px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="grid sm:grid-cols-5 gap-3">
                <input
                  type="text"
                  value={experienceLevel}
                  onChange={(e) => setExperienceLevel(e.target.value)}
                  placeholder="Experience level"
                  className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#071B49] px-3 py-2.5 text-sm"
                />
                <input
                  type="text"
                  value={salaryRange}
                  onChange={(e) => setSalaryRange(e.target.value)}
                  placeholder="Salary range (e.g. €50k–€65k)"
                  className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#071B49] px-3 py-2.5 text-sm"
                />
                <select
                  value={workMode}
                  onChange={(e) => setWorkMode(e.target.value as 'remote' | 'hybrid' | 'onsite')}
                  className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#071B49] px-3 py-2.5 text-sm"
                >
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="onsite">On-site</option>
                </select>
                <select
                  value={employmentType}
                  onChange={(e) =>
                    setEmploymentType(
                      e.target.value as 'full-time' | 'part-time' | 'contract' | 'internship'
                    )
                  }
                  className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#071B49] px-3 py-2.5 text-sm"
                >
                  <option value="full-time">Full-time</option>
                  <option value="part-time">Part-time</option>
                  <option value="contract">Contract</option>
                  <option value="internship">Internship</option>
                </select>
                <input
                  type="date"
                  required
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#071B49] px-3 py-2.5 text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold">Visibility:</span>
                  <select
                    value={jobStatus}
                    onChange={(e) =>
                      setJobStatus(e.target.value as 'draft' | 'published' | 'closed')
                    }
                    className="rounded-lg border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#071B49] px-3 py-1.5 text-xs"
                  >
                    <option value="draft">Draft (Private)</option>
                    <option value="published" disabled={!isVerifiedEmployer}>
                      Published {!isVerifiedEmployer ? '(Requires Verification)' : ''}
                    </option>
                    <option value="closed">Closed</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-[#168BFF] text-white text-xs font-semibold hover:bg-[#123C94] cursor-pointer disabled:opacity-60 min-h-[44px]"
                >
                  {saving ? 'Saving...' : editingJobId ? 'Update Posting' : 'Save Job Posting'}
                </button>
              </div>
            </form>
          )}

          {jobs.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-300">
              No job postings created yet. Click &ldquo;Post New Job&rdquo; above to begin.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
              {jobs.map((job) => (
                <div
                  key={job.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-sm font-bold text-[#071B49] dark:text-white">
                        {job.title}
                      </p>
                      <span className="text-xs font-semibold capitalize text-[#168BFF]">
                        · {job.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
                      {job.location} · {job.workMode} · {job.employmentType} · Deadline{' '}
                      <span className="font-mono tabular-nums">{job.deadline}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditJob(job)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#123C94] text-xs font-semibold hover:bg-slate-50 dark:hover:bg-[#123C94]/40 cursor-pointer"
                    >
                      Edit
                    </button>
                    {job.id && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteJob(job.id!)}
                        aria-label={`Delete ${job.title}`}
                        className="p-2 rounded-lg text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Applications & Interviews Pipeline */}
      {(mode === 'home' || mode === 'candidates') && (
        <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-[#071B49] dark:text-white">
              Applicant Pipeline ({filteredApplications.length})
            </h2>
            <select
              value={appFilterStatus}
              onChange={(e) => setAppFilterStatus(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3 py-2 text-xs"
            >
              <option value="all">All Statuses</option>
              <option value="Submitted">Submitted</option>
              <option value="Under Review">Under Review</option>
              <option value="Shortlisted">Shortlisted</option>
              <option value="Interview Scheduled">Interview Scheduled</option>
              <option value="Interview Completed">Interview Completed</option>
              <option value="Accepted">Accepted</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>

          {filteredApplications.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-300">
              No job applications match the selected filter.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
              {filteredApplications.map((app) => (
                <div key={app.id} className="py-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="font-display text-sm font-bold text-[#071B49] dark:text-white">
                        {app.candidateName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-300">
                        Applied for <span className="font-semibold">{app.jobTitle}</span> · Status:{' '}
                        <span className="font-semibold text-[#168BFF]">{app.status}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {app.cvSharedWithEmployer && app.cvFileRef && (
                        <button
                          type="button"
                          onClick={() => void handleDownloadCandidateCv(app)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#123C94] text-xs font-semibold hover:bg-slate-50 dark:hover:bg-[#123C94]/40 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          View Shared CV
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onStartChat(app.candidateId, app.candidateName)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#123C94] text-xs font-semibold hover:bg-slate-50 dark:hover:bg-[#123C94]/40 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Message
                      </button>
                      {app.status !== 'Withdrawn' && (
                        <button
                          type="button"
                          onClick={() => setInterviewTarget(app)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#071B49] dark:bg-[#168BFF] text-white text-xs font-semibold cursor-pointer"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          Schedule Interview
                        </button>
                      )}
                    </div>
                  </div>

                  {app.coverLetter && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 bg-[#F5F7FA] dark:bg-[#040E27] rounded-xl p-3">
                      {app.coverLetter}
                    </p>
                  )}

                  {app.status !== 'Withdrawn' && (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-slate-500">Update stage:</span>
                      {(
                        [
                          'Under Review',
                          'Shortlisted',
                          'Interview Completed',
                          'Accepted',
                          'Rejected',
                        ] as ApplicationStatus[]
                      ).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => void handleUpdateApplicationStatus(app, st)}
                          className={`px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer ${
                            app.status === st
                              ? 'bg-[#168BFF] border-[#168BFF] text-white'
                              : 'border-slate-300 dark:border-[#123C94] hover:border-[#168BFF]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Talent Discovery (Consenting Candidates) */}
      {(mode === 'home' || mode === 'candidates') && (
        <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#071B49] dark:text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-[#168BFF]" />
                Discoverable Talent Directory ({filteredCandidates.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-300">
                Only professionals who explicitly enabled employer discovery appear here. Sensitive
                immigration documents remain private.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={candidateSearch}
                onChange={(e) => setCandidateSearch(e.target.value)}
                placeholder="Search skills, roles, country..."
                className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] pl-10 pr-3.5 py-2 text-sm"
              />
            </div>
          </div>

          {filteredCandidates.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-300">
              No matching discoverable candidates at this moment.
            </p>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {filteredCandidates.map((cand) => (
                <div
                  key={cand.userId}
                  className="rounded-xl border border-slate-200 dark:border-[#123C94] bg-[#F5F7FA] dark:bg-[#040E27] p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-bold text-[#071B49] dark:text-white">
                          {cand.displayName}
                        </h3>
                        <p className="text-xs text-[#123C94] dark:text-[#8DEBFF] font-medium">
                          {cand.headline}
                        </p>
                      </div>
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-300 mt-1.5">
                      {cand.country} · {cand.workModePreference || 'Flexible'} ·{' '}
                      {cand.availability || 'Available'}
                    </p>
                    {cand.skillsSummary.length > 0 && (
                      <p className="text-xs text-slate-600 dark:text-slate-200 mt-2">
                        <span className="font-semibold">Skills:</span>{' '}
                        {cand.skillsSummary.slice(0, 8).join(', ')}
                      </p>
                    )}
                    {cand.languages.length > 0 && (
                      <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
                        Languages: {cand.languages.join(', ')}
                      </p>
                    )}
                  </div>
                  <div className="pt-2 border-t border-slate-200 dark:border-[#123C94] flex justify-end">
                    <button
                      type="button"
                      onClick={() => onStartChat(cand.userId, cand.displayName)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#168BFF] text-white text-xs font-semibold hover:bg-[#123C94] cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Invite to Connect
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Interview Scheduling Modal */}
      {interviewTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 shadow-xl">
            <h3 className="font-display text-lg font-bold mb-1">
              Schedule Interview with {interviewTarget.candidateName}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-300 mb-4">
              Role: {interviewTarget.jobTitle}
            </p>
            <form onSubmit={(e) => void handleScheduleInterview(e)} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Date &amp; Time</label>
                <input
                  type="datetime-local"
                  required
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Meeting Link</label>
                <input
                  type="url"
                  value={meetingLink}
                  onChange={(e) => setMeetingLink(e.target.value)}
                  placeholder="https://meet.google.com/..."
                  className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Preparation Notes</label>
                <textarea
                  rows={3}
                  value={interviewNotes}
                  onChange={(e) => setInterviewNotes(e.target.value)}
                  placeholder="Share format, interviewers, or topics..."
                  className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setInterviewTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-[#168BFF] text-white text-xs font-semibold cursor-pointer"
                >
                  {saving ? 'Scheduling...' : 'Send Interview Invite'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
