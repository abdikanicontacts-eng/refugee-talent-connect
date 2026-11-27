import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Briefcase,
  CheckCircle2,
  Download,
  FileText,
  Flag,
  Globe,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  Users,
  XCircle,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { DEFAULT_COUNTRY_RESOURCES } from '../data/countryResources';
import { fetchPrivateFileBlobUrl } from '../lib/api';
import {
  clampString,
  db,
  handleFirestoreError,
  makeSafeDocId,
  OperationType,
} from '../lib/firebase';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  type AuditLogItem,
  type CommunityProfile,
  type CredentialDocumentItem,
  type CredentialStatus,
  type EmployerProfile,
  type EmployerVerificationItem,
  type JobPosting,
  type ReportItem,
  type UserAccount,
} from '../types';

export const AdminDashboard: React.FC<{
  mode: 'overview' | 'users' | 'jobs' | 'reviews' | 'settings';
}> = ({ mode }) => {
  const { firebaseUser, isAdmin } = useAuth();
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [employerProfiles, setEmployerProfiles] = useState<EmployerProfile[]>([]);
  const [employerVerifs, setEmployerVerifs] = useState<EmployerVerificationItem[]>([]);
  const [communityProfiles, setCommunityProfiles] = useState<CommunityProfile[]>([]);
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [documents, setDocuments] = useState<CredentialDocumentItem[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  // Aggregate SDG counters
  const [counts, setCounts] = useState({
    refugees: 0,
    mentors: 0,
    applications: 0,
    acceptedApplications: 0,
    interviews: 0,
    enrollments: 0,
    completedCourses: 0,
    mentorshipAccepted: 0,
    skillsMapped: 0,
  });

  // Credential review modal
  const [reviewDocTarget, setReviewDocTarget] = useState<CredentialDocumentItem | null>(null);
  const [reviewStatus, setReviewStatus] = useState<CredentialStatus>('Reviewed');
  const [reviewGuidance, setReviewGuidance] = useState('');
  const [reviewBridging, setReviewBridging] = useState('');

  // Employer review notes
  const [employerNotes, setEmployerNotes] = useState<Record<string, string>>({});

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadAdminData = useCallback(async () => {
    if (!firebaseUser || !isAdmin) return;
    try {
      const [
        usersSnap,
        empProfSnap,
        empVerifSnap,
        comSnap,
        jobsSnap,
        docsSnap,
        reportsSnap,
        logsSnap,
        appsSnap,
        intSnap,
        enrollSnap,
        mentorReqSnap,
        skillsSnap,
      ] = await Promise.all([
        getDocs(collection(db, 'users')),
        getDocs(collection(db, 'employerProfiles')),
        getDocs(collection(db, 'employerVerifications')),
        getDocs(collection(db, 'communityProfiles')),
        getDocs(collection(db, 'jobs')),
        getDocs(collection(db, 'credentialDocuments')),
        getDocs(collection(db, 'reports')),
        getDocs(collection(db, 'auditLogs')),
        getDocs(collection(db, 'jobApplications')),
        getDocs(collection(db, 'interviews')),
        getDocs(collection(db, 'courseEnrollments')),
        getDocs(collection(db, 'mentorshipRequests')),
        getDocs(collection(db, 'userSkills')),
      ]);

      const userList = usersSnap.docs.map((d) => d.data() as UserAccount);
      setUsers(userList);
      setEmployerProfiles(empProfSnap.docs.map((d) => d.data() as EmployerProfile));
      setEmployerVerifs(
        empVerifSnap.docs.map((d) => ({ id: d.id, ...(d.data() as EmployerVerificationItem) }))
      );
      setCommunityProfiles(comSnap.docs.map((d) => d.data() as CommunityProfile));
      setJobs(jobsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as JobPosting) })));
      setDocuments(
        docsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as CredentialDocumentItem) }))
      );
      setReports(reportsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as ReportItem) })));

      const logs = logsSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as AuditLogItem) }))
        .sort((a, b) => {
          const tA = (a.createdAt as { seconds?: number })?.seconds || 0;
          const tB = (b.createdAt as { seconds?: number })?.seconds || 0;
          return tB - tA;
        });
      setAuditLogs(logs.slice(0, 60));

      const acceptedApps = appsSnap.docs.filter((d) => d.data().status === 'Accepted').length;
      const completedCourses = enrollSnap.docs.filter((d) => d.data().completed === true).length;
      const acceptedMentor = mentorReqSnap.docs.filter((d) => d.data().status === 'accepted').length;

      setCounts({
        refugees: userList.filter((u) => u.role === 'refugee').length,
        mentors: userList.filter((u) => u.role === 'community').length,
        applications: appsSnap.size,
        acceptedApplications: acceptedApps,
        interviews: intSnap.size,
        enrollments: enrollSnap.size,
        completedCourses,
        mentorshipAccepted: acceptedMentor,
        skillsMapped: skillsSnap.size,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'adminDashboard');
    }
  }, [firebaseUser, isAdmin]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const writeAudit = async (action: string, targetCollection: string, targetId: string, details: string) => {
    if (!firebaseUser) return;
    await setDoc(doc(db, 'auditLogs', makeSafeDocId('adm', firebaseUser.uid, String(Date.now()))), {
      actorId: firebaseUser.uid,
      action: clampString(action, 120),
      targetCollection: clampString(targetCollection, 80),
      targetId: clampString(targetId, 128),
      details: clampString(details, 500),
      createdAt: serverTimestamp(),
    });
  };

  const handleToggleUserSuspension = async (user: UserAccount) => {
    if (user.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) {
      setErrorMsg('Primary bootstrapped administrator cannot be suspended.');
      return;
    }
    const nextStatus = user.accountStatus === 'suspended' ? 'active' : 'suspended';
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        accountStatus: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await writeAudit(
        `user_${nextStatus}`,
        'users',
        user.uid,
        `Changed accountStatus to ${nextStatus}`
      );
      setFeedback(`Updated ${user.fullName} to ${nextStatus}.`);
      await loadAdminData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const handleAssignAdminRole = async (user: UserAccount) => {
    if (!firebaseUser) return;
    setErrorMsg('');
    try {
      if (user.role === 'admin') {
        if (user.uid === firebaseUser.uid || user.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) {
          setErrorMsg('Cannot remove your own or bootstrapped admin privileges.');
          return;
        }
        await deleteDoc(doc(db, 'admins', user.uid));
        await updateDoc(doc(db, 'users', user.uid), {
          role: 'community',
          updatedAt: serverTimestamp(),
        });
        await writeAudit('admin_revoked', 'admins', user.uid, `Revoked admin from ${user.email}`);
        setFeedback(`Revoked admin role from ${user.fullName}.`);
      } else {
        await setDoc(doc(db, 'admins', user.uid), {
          uid: user.uid,
          email: user.email,
          assignedBy: firebaseUser.uid,
          createdAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'users', user.uid), {
          role: 'admin',
          updatedAt: serverTimestamp(),
        });
        await writeAudit('admin_granted', 'admins', user.uid, `Granted admin to ${user.email}`);
        setFeedback(`Granted administrator privileges to ${user.fullName}.`);
      }
      await loadAdminData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Role update failed');
    }
  };

  const handleVerifyEmployer = async (
    employerId: string,
    companyName: string,
    decision: 'verified' | 'rejected'
  ) => {
    setErrorMsg('');
    try {
      const notes = clampString(
        employerNotes[employerId] ||
          (decision === 'verified'
            ? 'Verified organization registration and identity.'
            : 'Insufficient verification documentation provided.'),
        1000
      );

      await updateDoc(doc(db, 'employerProfiles', employerId), {
        verificationStatus: decision,
        updatedAt: serverTimestamp(),
      });

      const hasVerifDoc = employerVerifs.some((v) => v.employerId === employerId);
      if (hasVerifDoc) {
        await updateDoc(doc(db, 'employerVerifications', employerId), {
          status: decision,
          reviewerNotes: notes,
          updatedAt: serverTimestamp(),
        });
      }

      await addDoc(collection(db, 'notifications'), {
        userId: employerId,
        type: 'security',
        title: `Employer verification ${decision}`,
        body: `${companyName} verification status updated to ${decision}.`,
        isRead: false,
        createdAt: serverTimestamp(),
      });

      await writeAudit(
        `employer_${decision}`,
        'employerProfiles',
        employerId,
        `${companyName} marked ${decision}`
      );
      setFeedback(`Employer ${companyName} marked ${decision}.`);
      await loadAdminData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Verification update failed');
    }
  };

  const handleVerifyCommunity = async (
    userId: string,
    orgName: string,
    decision: 'verified' | 'rejected'
  ) => {
    try {
      await updateDoc(doc(db, 'communityProfiles', userId), {
        verificationStatus: decision,
        updatedAt: serverTimestamp(),
      });
      await addDoc(collection(db, 'notifications'), {
        userId,
        type: 'security',
        title: `Community partner ${decision}`,
        body: `${orgName} verification status updated to ${decision}.`,
        isRead: false,
        createdAt: serverTimestamp(),
      });
      await writeAudit(
        `community_${decision}`,
        'communityProfiles',
        userId,
        `${orgName} marked ${decision}`
      );
      setFeedback(`Partner ${orgName} marked ${decision}.`);
      await loadAdminData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `communityProfiles/${userId}`);
    }
  };

  const handleSubmitCredentialReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !reviewDocTarget?.id) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await addDoc(collection(db, 'credentialReviews'), {
        documentId: reviewDocTarget.id,
        userId: reviewDocTarget.userId,
        reviewerId: firebaseUser.uid,
        status: reviewStatus,
        guidance: clampString(reviewGuidance, 2500),
        bridgingRecommendation: clampString(reviewBridging, 1000),
        createdAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'credentialDocuments', reviewDocTarget.id), {
        status: reviewStatus,
        updatedAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'notifications'), {
        userId: reviewDocTarget.userId,
        type: 'credential',
        title: `Credential status: ${reviewStatus}`,
        body: `Your document "${reviewDocTarget.title}" was reviewed. View guidance in Credential Center.`,
        isRead: false,
        createdAt: serverTimestamp(),
      });

      await writeAudit(
        'credential_reviewed',
        'credentialDocuments',
        reviewDocTarget.id,
        `Status set to ${reviewStatus}`
      );

      setReviewDocTarget(null);
      setReviewGuidance('');
      setReviewBridging('');
      setFeedback('Credential review saved and applicant notified.');
      await loadAdminData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save credential review');
    } finally {
      setBusy(false);
    }
  };

  const handleViewVaultFile = async (fileRef: string, fileName: string) => {
    try {
      const blobUrl = await fetchPrivateFileBlobUrl(fileRef);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = fileName || 'credential-document';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to open document');
    }
  };

  const handleUpdateReport = async (reportId: string, status: ReportItem['status']) => {
    try {
      await updateDoc(doc(db, 'reports', reportId), { status });
      await writeAudit('report_moderated', 'reports', reportId, `Set status to ${status}`);
      setFeedback(`Report updated to ${status}.`);
      await loadAdminData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
    }
  };

  const handleDeleteJobAdmin = async (jobId: string, title: string) => {
    try {
      await deleteDoc(doc(db, 'jobs', jobId));
      await writeAudit('job_removed', 'jobs', jobId, `Removed job ${title}`);
      setFeedback(`Job "${title}" removed.`);
      await loadAdminData();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `jobs/${jobId}`);
    }
  };

  const handleSeedCountryResources = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      for (const item of DEFAULT_COUNTRY_RESOURCES) {
        const safeKey = makeSafeDocId(item.country.toLowerCase());
        await setDoc(doc(db, 'countryResources', safeKey), {
          country: item.country,
          workAuthorization: item.workAuthorization,
          employmentRights: item.employmentRights,
          employerCompliance: item.employerCompliance,
          bankingAccess: item.bankingAccess,
          digitalPayments: item.digitalPayments,
          remoteAndContracting: item.remoteAndContracting,
          officialLinks: item.officialLinks,
          lastReviewedAt: item.lastReviewedAt,
        });
      }
      await writeAudit(
        'seeded_country_resources',
        'countryResources',
        'batch',
        `Synchronized ${DEFAULT_COUNTRY_RESOURCES.length} country legal/financial guides`
      );
      setFeedback(
        `Synchronized ${DEFAULT_COUNTRY_RESOURCES.length} country legal and banking guides to Firestore.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to seed country resources');
    } finally {
      setBusy(false);
    }
  };

  const pendingCounts = useMemo(() => {
    return {
      employers: employerProfiles.filter((e) => e.verificationStatus === 'pending').length,
      communities: communityProfiles.filter((c) => c.verificationStatus === 'pending').length,
      credentials: documents.filter(
        (d) => d.status === 'Submitted' || d.status === 'Under Review'
      ).length,
      reports: reports.filter((r) => r.status === 'open').length,
    };
  }, [employerProfiles, communityProfiles, documents, reports]);

  if (!isAdmin) {
    return (
      <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-8 text-center">
        <Shield className="w-8 h-8 text-red-600 mx-auto mb-2" />
        <h2 className="font-display text-lg font-bold">Administrator Access Required</h2>
        <p className="text-sm text-slate-500 mt-1">
          Only authorized platform administrators can view governance and moderation tools.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#168BFF] dark:text-[#8DEBFF] mb-1">
              <Shield className="w-4 h-4" />
              <span>Platform Governance &amp; SDG Impact Center</span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#071B49] dark:text-white">
              Administrator Command Center
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
              Real-time verification queues, user access governance, credential recognition, and UN
              SDG impact telemetry.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#040E27] border border-slate-200 dark:border-[#123C94]">
              <p className="font-mono text-lg font-bold tabular-nums">{pendingCounts.employers}</p>
              <p className="text-[11px] text-slate-500">Employers Pending</p>
            </div>
            <div className="px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#040E27] border border-slate-200 dark:border-[#123C94]">
              <p className="font-mono text-lg font-bold tabular-nums">{pendingCounts.communities}</p>
              <p className="text-[11px] text-slate-500">Partners Pending</p>
            </div>
            <div className="px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#040E27] border border-slate-200 dark:border-[#123C94]">
              <p className="font-mono text-lg font-bold tabular-nums">{pendingCounts.credentials}</p>
              <p className="text-[11px] text-slate-500">Credential Queue</p>
            </div>
            <div className="px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#040E27] border border-slate-200 dark:border-[#123C94]">
              <p className="font-mono text-lg font-bold tabular-nums">{pendingCounts.reports}</p>
              <p className="text-[11px] text-slate-500">Open Reports</p>
            </div>
          </div>
        </div>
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

      {/* Overview: SDG Impact Analytics */}
      {mode === 'overview' && (
        <>
          <section className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-5">
              <p className="font-mono text-xs font-semibold text-[#168BFF]">SDG 4 · Education</p>
              <p className="font-mono text-2xl font-bold tabular-nums mt-2">
                {counts.completedCourses} / {counts.enrollments}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
                Courses completed / enrollments
              </p>
            </div>
            <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-5">
              <p className="font-mono text-xs font-semibold text-[#168BFF]">SDG 8 · Decent Work</p>
              <p className="font-mono text-2xl font-bold tabular-nums mt-2">
                {counts.acceptedApplications} / {counts.applications}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
                Accepted hires / total applications
              </p>
            </div>
            <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-5">
              <p className="font-mono text-xs font-semibold text-[#168BFF]">SDG 10 · Inclusion</p>
              <p className="font-mono text-2xl font-bold tabular-nums mt-2">
                {counts.skillsMapped}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
                Verified &amp; AI-structured skills mapped
              </p>
            </div>
            <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-5">
              <p className="font-mono text-xs font-semibold text-[#168BFF]">SDG 16 · Institutions</p>
              <p className="font-mono text-2xl font-bold tabular-nums mt-2">
                {documents.length}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
                Credential records tracked
              </p>
            </div>
            <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-5">
              <p className="font-mono text-xs font-semibold text-[#168BFF]">SDG 17 · Partnerships</p>
              <p className="font-mono text-2xl font-bold tabular-nums mt-2">
                {counts.mentorshipAccepted}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
                Active mentorship partnerships
              </p>
            </div>
          </section>

          <section className="grid md:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-3">
              <h2 className="font-display text-base font-bold flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#168BFF]" />
                Ecosystem Composition
              </h2>
              <div className="divide-y divide-slate-200 dark:divide-[#123C94] text-sm">
                <div className="py-2.5 flex justify-between">
                  <span>Registered Professionals</span>
                  <span className="font-mono font-bold tabular-nums">{counts.refugees}</span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span>Verified Employers</span>
                  <span className="font-mono font-bold tabular-nums">
                    {employerProfiles.filter((e) => e.verificationStatus === 'verified').length} /{' '}
                    {employerProfiles.length}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span>Verified NGOs &amp; Mentors</span>
                  <span className="font-mono font-bold tabular-nums">
                    {communityProfiles.filter((c) => c.verificationStatus === 'verified').length} /{' '}
                    {communityProfiles.length}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span>Published Vacancies</span>
                  <span className="font-mono font-bold tabular-nums">
                    {jobs.filter((j) => j.status === 'published').length} / {jobs.length}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span>Scheduled Interviews</span>
                  <span className="font-mono font-bold tabular-nums">{counts.interviews}</span>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-3">
              <h2 className="font-display text-base font-bold flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#168BFF]" />
                Recent Immutable Audit Events
              </h2>
              {auditLogs.length === 0 ? (
                <p className="text-sm text-slate-500">No audit events recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-[#123C94] max-h-64 overflow-y-auto text-xs">
                  {auditLogs.slice(0, 10).map((log) => (
                    <div key={log.id} className="py-2.5">
                      <p className="font-semibold text-[#071B49] dark:text-white">
                        {log.action} · {log.targetCollection}
                      </p>
                      <p className="text-slate-500 dark:text-slate-300 mt-0.5">{log.details}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </>
      )}

      {/* Users Management */}
      {mode === 'users' && (
        <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <Users className="w-5 h-5 text-[#168BFF]" />
            User Directory &amp; Role Governance ({users.length})
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
            {users.map((u) => (
              <div
                key={u.uid}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="font-display text-sm font-bold text-[#071B49] dark:text-white">
                    {u.fullName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-300">
                    {u.email} · {u.country} · Role:{' '}
                    <span className="font-semibold capitalize text-[#168BFF]">{u.role}</span> ·
                    Status: <span className="capitalize">{u.accountStatus}</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleAssignAdminRole(u)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#123C94] text-xs font-semibold hover:bg-slate-50 dark:hover:bg-[#123C94]/40 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {u.role === 'admin' ? 'Revoke Admin' : 'Assign Admin'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleUserSuspension(u)}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      u.accountStatus === 'suspended'
                        ? 'bg-emerald-600 text-white'
                        : 'border border-red-300 text-red-600'
                    }`}
                  >
                    {u.accountStatus === 'suspended' ? (
                      <>
                        <UserCheck className="w-3.5 h-3.5" />
                        Reactivate
                      </>
                    ) : (
                      <>
                        <UserX className="w-3.5 h-3.5" />
                        Suspend
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Jobs Moderation */}
      {mode === 'jobs' && (
        <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-[#168BFF]" />
            Platform Job Moderation ({jobs.length})
          </h2>
          {jobs.length === 0 ? (
            <p className="text-sm text-slate-500">No job listings exist yet.</p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
              {jobs.map((job) => (
                <div
                  key={job.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-display text-sm font-bold">{job.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-300">
                      {job.companyName} · {job.location} · Status:{' '}
                      <span className="font-semibold capitalize text-[#168BFF]">{job.status}</span>
                    </p>
                  </div>
                  {job.id && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteJobAdmin(job.id!, job.title)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-300 text-red-600 text-xs font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove Listing
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Verification Queues, Credential Review & Safety Reports */}
      {mode === 'reviews' && (
        <div className="space-y-6">
          {/* Employer Verification Queue */}
          <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">
              Employer Verification Queue ({employerProfiles.length})
            </h2>
            {employerProfiles.length === 0 ? (
              <p className="text-sm text-slate-500">No employer registrations yet.</p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
                {employerProfiles.map((emp) => (
                  <div key={emp.userId} className="py-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="font-display text-sm font-bold">{emp.companyName}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-300">
                          {emp.industry} · {emp.country} · Reg ID:{' '}
                          {emp.registrationNumber || 'Not provided'} · Status:{' '}
                          <span className="font-semibold capitalize text-[#168BFF]">
                            {emp.verificationStatus}
                          </span>
                        </p>
                        {emp.website && (
                          <p className="text-xs text-[#168BFF] mt-0.5">{emp.website}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void handleVerifyEmployer(emp.userId, emp.companyName, 'verified')
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Verify
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleVerifyEmployer(emp.userId, emp.companyName, 'rejected')
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-300 text-red-600 text-xs font-semibold cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={employerNotes[emp.userId] || ''}
                      onChange={(e) =>
                        setEmployerNotes((prev) => ({ ...prev, [emp.userId]: e.target.value }))
                      }
                      placeholder="Optional reviewer note..."
                      className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-[#F5F7FA] dark:bg-[#040E27] px-3 py-2 text-xs"
                    />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Community & NGO Verification Queue */}
          <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">
              Community &amp; NGO Partner Verification ({communityProfiles.length})
            </h2>
            {communityProfiles.length === 0 ? (
              <p className="text-sm text-slate-500">No community partners registered yet.</p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
                {communityProfiles.map((com) => (
                  <div
                    key={com.userId}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-display text-sm font-bold">{com.organizationName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-300">
                        {com.organizationType} · {com.country} · Status:{' '}
                        <span className="font-semibold capitalize text-[#168BFF]">
                          {com.verificationStatus}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void handleVerifyCommunity(
                            com.userId,
                            com.organizationName,
                            'verified'
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        Verify Partner
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void handleVerifyCommunity(
                            com.userId,
                            com.organizationName,
                            'rejected'
                          )
                        }
                        className="px-3 py-1.5 rounded-lg border border-red-300 text-red-600 text-xs font-semibold cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Credential Recognition Workbench */}
          <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Award className="w-5 h-5 text-[#168BFF]" />
              Credential Review Workbench ({documents.length})
            </h2>
            {documents.length === 0 ? (
              <p className="text-sm text-slate-500">No credential submissions yet.</p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
                {documents.map((d) => (
                  <div
                    key={d.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-display text-sm font-bold">{d.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-300">
                        {d.documentType} · Status:{' '}
                        <span className="font-semibold text-[#168BFF]">{d.status}</span>
                      </p>
                      {d.notes && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{d.notes}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {d.fileRef && (
                        <button
                          type="button"
                          onClick={() => void handleViewVaultFile(d.fileRef, d.fileName)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#123C94] text-xs font-semibold cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Inspect File
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setReviewDocTarget(d);
                          setReviewStatus('Reviewed');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#168BFF] text-white text-xs font-semibold cursor-pointer"
                      >
                        Write Review
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Safety Reports Moderation */}
          <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Flag className="w-5 h-5 text-red-600" />
              Abuse &amp; Safety Reports ({reports.length})
            </h2>
            {reports.length === 0 ? (
              <p className="text-sm text-slate-500">No abuse or safety reports filed.</p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
                {reports.map((rep) => (
                  <div
                    key={rep.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-display text-sm font-bold">
                        Target: {rep.targetType} ({rep.targetId})
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                        {rep.reason}
                      </p>
                      <p className="text-xs text-[#168BFF] mt-1 font-semibold capitalize">
                        Status: {rep.status}
                      </p>
                    </div>
                    {rep.id && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleUpdateReport(rep.id!, 'resolved')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          Resolve
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleUpdateReport(rep.id!, 'dismissed')}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Platform Settings & Audit Logs */}
      {mode === 'settings' && (
        <div className="space-y-6">
          <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-3">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#168BFF]" />
              Country Legal &amp; Financial Resources Sync
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Publish or refresh curated official resources across {DEFAULT_COUNTRY_RESOURCES.length}{' '}
              destination countries in Cloud Firestore.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSeedCountryResources()}
              className="px-5 py-2.5 rounded-xl bg-[#168BFF] text-white text-xs font-semibold hover:bg-[#123C94] cursor-pointer disabled:opacity-60"
            >
              {busy ? 'Synchronizing...' : 'Sync Country Legal & Financial Guides'}
            </button>
          </section>

          <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-3">
            <h2 className="font-display text-lg font-bold">Full Security Audit Log ({auditLogs.length})</h2>
            <div className="divide-y divide-slate-200 dark:divide-[#123C94] max-h-96 overflow-y-auto text-xs">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                  <div>
                    <span className="font-semibold text-[#071B49] dark:text-white">{log.action}</span>{' '}
                    · {log.targetCollection}/{log.targetId}
                    <p className="text-slate-500 dark:text-slate-300">{log.details}</p>
                  </div>
                  <span className="font-mono text-slate-400">Actor: {log.actorId.slice(0, 8)}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Credential Review Modal */}
      {reviewDocTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 shadow-xl">
            <h3 className="font-display text-lg font-bold mb-1">
              Review Credential: {reviewDocTarget.title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-300 mb-4">
              Be accurate: only mark &ldquo;Officially Verified by Authorized Institution&rdquo; if
              formal institutional confirmation has been completed.
            </p>
            <form onSubmit={(e) => void handleSubmitCredentialReview(e)} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Review Outcome</label>
                <select
                  value={reviewStatus}
                  onChange={(e) => setReviewStatus(e.target.value as CredentialStatus)}
                  className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3 py-2.5 text-sm"
                >
                  <option value="Under Review">Under Review</option>
                  <option value="Additional Information Required">
                    Additional Information Required
                  </option>
                  <option value="Reviewed">Reviewed (Guidance Issued)</option>
                  <option value="Officially Verified by Authorized Institution">
                    Officially Verified by Authorized Institution
                  </option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Assessment Guidance</label>
                <textarea
                  rows={3}
                  required
                  minLength={2}
                  value={reviewGuidance}
                  onChange={(e) => setReviewGuidance(e.target.value)}
                  placeholder="Provide clear, honest evaluation feedback..."
                  className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Recommended Bridging / Next Step
                </label>
                <input
                  type="text"
                  value={reviewBridging}
                  onChange={(e) => setReviewBridging(e.target.value)}
                  placeholder="e.g. Apply for ENIC-NARIC equivalency or bridging exam"
                  className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewDocTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-xl bg-[#168BFF] text-white text-xs font-semibold cursor-pointer"
                >
                  {busy ? 'Saving...' : 'Submit Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
