import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  FileSearch,
  Scale,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { NavTabId } from '../components/AppShell';
import type {
  CourseEnrollmentItem,
  CredentialDocumentItem,
  JobApplicationItem,
  JobPosting,
  UserSkill,
} from '../types';

export const RefugeeDashboard: React.FC<{ onNavigate: (tab: NavTabId) => void }> = ({
  onNavigate,
}) => {
  const { firebaseUser, account, refugeeProfile } = useAuth();
  const [skillsCount, setSkillsCount] = useState(0);
  const [applications, setApplications] = useState<JobApplicationItem[]>([]);
  const [savedCount, setSavedCount] = useState(0);
  const [enrollments, setEnrollments] = useState<CourseEnrollmentItem[]>([]);
  const [credentials, setCredentials] = useState<CredentialDocumentItem[]>([]);
  const [openJobsCount, setOpenJobsCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!firebaseUser) return;
    const load = async () => {
      setLoading(true);
      try {
        const [skillsSnap, appsSnap, savedSnap, enrollSnap, credSnap, jobsSnap] = await Promise.all([
          getDocs(query(collection(db, 'userSkills'), where('userId', '==', firebaseUser.uid))),
          getDocs(
            query(collection(db, 'jobApplications'), where('candidateId', '==', firebaseUser.uid))
          ),
          getDocs(query(collection(db, 'savedJobs'), where('userId', '==', firebaseUser.uid))),
          getDocs(
            query(collection(db, 'courseEnrollments'), where('userId', '==', firebaseUser.uid))
          ),
          getDocs(
            query(collection(db, 'credentialDocuments'), where('userId', '==', firebaseUser.uid))
          ),
          getDocs(query(collection(db, 'jobs'), where('status', '==', 'published'))),
        ]);
        setSkillsCount(skillsSnap.size);
        setApplications(
          appsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as JobApplicationItem) }))
        );
        setSavedCount(savedSnap.size);
        setEnrollments(
          enrollSnap.docs.map((d) => ({ id: d.id, ...(d.data() as CourseEnrollmentItem) }))
        );
        setCredentials(
          credSnap.docs.map((d) => ({ id: d.id, ...(d.data() as CredentialDocumentItem) }))
        );
        setOpenJobsCount(
          jobsSnap.docs.map((d) => d.data() as JobPosting).filter((j) => j.status === 'published')
            .length
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'dashboard');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [firebaseUser]);

  const completion = refugeeProfile?.profileCompletion ?? 25;

  const quickActions = [
    {
      title: 'AI CV Analyzer',
      desc: 'Upload PDF or DOCX to extract skills, career paths & interview questions.',
      icon: FileSearch,
      tab: 'ai-cv' as NavTabId,
    },
    {
      title: 'Job Marketplace & AI Matching',
      desc: 'Compare your background against verified employer vacancies.',
      icon: Briefcase,
      tab: 'jobs' as NavTabId,
    },
    {
      title: 'Credential Recognition',
      desc: 'Submit qualifications or request alternative skills assessments.',
      icon: Award,
      tab: 'credentials' as NavTabId,
    },
    {
      title: 'Mentorship Network',
      desc: 'Connect with verified industry mentors and NGO career advisors.',
      icon: Users,
      tab: 'mentors' as NavTabId,
    },
    {
      title: 'Learning & Training Center',
      desc: 'Build digital, language, and technical skills with partner courses.',
      icon: BookOpen,
      tab: 'learning' as NavTabId,
    },
    {
      title: 'Legal & Financial Access',
      desc: 'Country-specific work permits, rights, and banking guidance.',
      icon: Scale,
      tab: 'legal' as NavTabId,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome & Profile Completion */}
      <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <p className="text-xs font-semibold text-[#168BFF] dark:text-[#8DEBFF] mb-1">
              Professional Workspace · {account?.country}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#071B49] dark:text-white">
              Welcome back, {account?.fullName}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5">
              {refugeeProfile?.headline ||
                'Complete your professional profile or analyze your CV to unlock personalized job matches.'}
            </p>
          </div>

          <div className="min-w-[240px] bg-[#F5F7FA] dark:bg-[#040E27] border border-slate-200 dark:border-[#123C94] rounded-xl p-4">
            <div className="flex items-center justify-between text-xs font-semibold mb-2">
              <span className="text-[#17233B] dark:text-slate-200">Profile Completion</span>
              <span className="font-mono tabular-nums text-[#168BFF]">{completion}%</span>
            </div>
            <div className="w-full h-2.5 bg-slate-200 dark:bg-[#123C94] rounded-full overflow-hidden mb-3">
              <div
                className="h-full bg-[#168BFF] transition-all duration-300"
                style={{ width: `${completion}%` }}
              />
            </div>
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="text-xs font-semibold text-[#123C94] dark:text-[#8DEBFF] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              Update Profile &amp; Privacy
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {refugeeProfile?.missingDocsDeclared && (
          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-[#123C94] flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <ShieldAlert className="w-4 h-4 text-[#E8C66A] shrink-0" />
            <span>
              Missing-document pathway enabled: your skills and work experience remain fully active
              while formal credentials are reviewed.
            </span>
          </div>
        )}
      </section>

      {/* Metrics Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-300">Verified Skills</p>
          <p className="font-mono text-2xl font-bold text-[#071B49] dark:text-white mt-1 tabular-nums">
            {loading ? '—' : skillsCount}
          </p>
        </div>
        <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-300">Open Vacancies</p>
          <p className="font-mono text-2xl font-bold text-[#168BFF] mt-1 tabular-nums">
            {loading ? '—' : openJobsCount}
          </p>
        </div>
        <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-300">Applications</p>
          <p className="font-mono text-2xl font-bold text-[#071B49] dark:text-white mt-1 tabular-nums">
            {loading ? '—' : applications.length}
          </p>
        </div>
        <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-300">Saved Jobs</p>
          <p className="font-mono text-2xl font-bold text-[#071B49] dark:text-white mt-1 tabular-nums">
            {loading ? '—' : savedCount}
          </p>
        </div>
        <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-4 col-span-2 lg:col-span-1">
          <p className="text-xs text-slate-500 dark:text-slate-300">Active Courses</p>
          <p className="font-mono text-2xl font-bold text-[#071B49] dark:text-white mt-1 tabular-nums">
            {loading ? '—' : enrollments.length}
          </p>
        </div>
      </section>

      {/* Action Modules */}
      <section>
        <h2 className="font-display text-lg font-bold text-[#071B49] dark:text-white mb-4">
          Career &amp; Support Modules
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {quickActions.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.title}
                type="button"
                onClick={() => onNavigate(item.tab)}
                className="text-left bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-5 hover:border-[#168BFF] transition-colors cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <Icon className="w-5 h-5 text-[#168BFF] mb-3" />
                  <h3 className="font-display text-base font-bold text-[#071B49] dark:text-white mb-1">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#123C94] dark:text-[#8DEBFF]">
                  Open module
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Applications & Credentials */}
      <section className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-bold text-[#071B49] dark:text-white">
              Recent Job Applications
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('jobs')}
              className="text-xs font-semibold text-[#168BFF] hover:underline cursor-pointer"
            >
              View All
            </button>
          </div>
          {applications.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-300">
              No job applications submitted yet. Browse the Jobs marketplace to apply.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
              {applications.slice(0, 4).map((app) => (
                <div key={app.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#17233B] dark:text-white truncate">
                      {app.jobTitle}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-300 truncate">
                      {app.companyName}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#123C94] dark:text-[#8DEBFF] whitespace-nowrap">
                    {app.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-bold text-[#071B49] dark:text-white">
              Credential Verification Status
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('credentials')}
              className="text-xs font-semibold text-[#168BFF] hover:underline cursor-pointer"
            >
              Manage
            </button>
          </div>
          {credentials.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-300">
              No credential documents submitted yet. You can request assessment or alternative skills
              validation at any time.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
              {credentials.slice(0, 4).map((cred) => (
                <div key={cred.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#17233B] dark:text-white truncate">
                      {cred.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-300 capitalize">
                      {cred.documentType.replace('_', ' ')}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#123C94] dark:text-[#8DEBFF] whitespace-nowrap">
                    {cred.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
