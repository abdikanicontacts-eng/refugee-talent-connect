import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  Plus,
  Save,
  Shield,
  Trash2,
  Upload,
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
import {
  deletePrivateFile,
  fetchPrivateFileBlobUrl,
  uploadPrivateFile,
} from '../lib/api';
import {
  clampString,
  clampStringList,
  db,
  handleFirestoreError,
  makeSafeDocId,
  OperationType,
} from '../lib/firebase';
import {
  MAX_LENGTHS,
  type EducationItem,
  type ProvenanceSource,
  type QualificationItem,
  type UserSkill,
  type WorkExperienceItem,
} from '../types';

const PROVENANCE_LABELS: Record<ProvenanceSource, string> = {
  user_submitted: 'User-Submitted',
  ai_extracted: 'AI-Extracted (Reviewed)',
  manually_reviewed: 'Manually Reviewed',
  officially_verified: 'Officially Verified',
};

export const ProfileView: React.FC = () => {
  const { firebaseUser, account, refugeeProfile, reloadAccountData } = useAuth();

  const [fullName, setFullName] = useState(account?.fullName || '');
  const [country, setCountry] = useState(account?.country || '');
  const [preferredLanguage, setPreferredLanguage] = useState(account?.preferredLanguage || 'English');
  const [headline, setHeadline] = useState(refugeeProfile?.headline || '');
  const [summary, setSummary] = useState(refugeeProfile?.summary || '');
  const [targetRolesInput, setTargetRolesInput] = useState(
    (refugeeProfile?.targetRoles || []).join(', ')
  );
  const [workModePreference, setWorkModePreference] = useState<
    'remote' | 'hybrid' | 'onsite' | 'any'
  >(refugeeProfile?.workModePreference || 'any');
  const [availability, setAvailability] = useState(refugeeProfile?.availability || 'Immediate');
  const [missingDocsDeclared, setMissingDocsDeclared] = useState(
    refugeeProfile?.missingDocsDeclared ?? false
  );
  const [allowEmployerDiscovery, setAllowEmployerDiscovery] = useState(
    refugeeProfile?.allowEmployerDiscovery ?? true
  );
  const [shareRefugeeStatus, setShareRefugeeStatus] = useState(
    refugeeProfile?.shareRefugeeStatus ?? false
  );

  const [skills, setSkills] = useState<UserSkill[]>([]);
  const [education, setEducation] = useState<EducationItem[]>([]);
  const [workExperience, setWorkExperience] = useState<WorkExperienceItem[]>([]);
  const [qualifications, setQualifications] = useState<QualificationItem[]>([]);

  // New Skill form
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillCategory, setNewSkillCategory] = useState<UserSkill['category']>('technical');
  const [newSkillProficiency, setNewSkillProficiency] =
    useState<UserSkill['proficiency']>('intermediate');

  // New Education form
  const [eduInst, setEduInst] = useState('');
  const [eduDegree, setEduDegree] = useState('');
  const [eduField, setEduField] = useState('');
  const [eduStart, setEduStart] = useState('');
  const [eduEnd, setEduEnd] = useState('');
  const [eduMissingDoc, setEduMissingDoc] = useState(false);

  // New Experience form
  const [expTitle, setExpTitle] = useState('');
  const [expCompany, setExpCompany] = useState('');
  const [expLocation, setExpLocation] = useState('');
  const [expStart, setExpStart] = useState('');
  const [expEnd, setExpEnd] = useState('');
  const [expDesc, setExpDesc] = useState('');

  // New Qualification form
  const [qualTitle, setQualTitle] = useState('');
  const [qualIssuer, setQualIssuer] = useState('');
  const [qualYear, setQualYear] = useState('');

  const [saving, setSaving] = useState(false);
  const [uploadingCv, setUploadingCv] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadSubRecords = useCallback(async () => {
    if (!firebaseUser) return;
    try {
      const [sSnap, eSnap, wSnap, qSnap] = await Promise.all([
        getDocs(query(collection(db, 'userSkills'), where('userId', '==', firebaseUser.uid))),
        getDocs(query(collection(db, 'education'), where('userId', '==', firebaseUser.uid))),
        getDocs(query(collection(db, 'workExperience'), where('userId', '==', firebaseUser.uid))),
        getDocs(query(collection(db, 'qualifications'), where('userId', '==', firebaseUser.uid))),
      ]);
      setSkills(sSnap.docs.map((d) => ({ id: d.id, ...(d.data() as UserSkill) })));
      setEducation(eSnap.docs.map((d) => ({ id: d.id, ...(d.data() as EducationItem) })));
      setWorkExperience(wSnap.docs.map((d) => ({ id: d.id, ...(d.data() as WorkExperienceItem) })));
      setQualifications(qSnap.docs.map((d) => ({ id: d.id, ...(d.data() as QualificationItem) })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'profileRecords');
    }
  }, [firebaseUser]);

  useEffect(() => {
    void loadSubRecords();
  }, [loadSubRecords]);

  useEffect(() => {
    if (account) {
      setFullName(account.fullName);
      setCountry(account.country);
      setPreferredLanguage(account.preferredLanguage);
    }
    if (refugeeProfile) {
      setHeadline(refugeeProfile.headline);
      setSummary(refugeeProfile.summary);
      setTargetRolesInput((refugeeProfile.targetRoles || []).join(', '));
      setWorkModePreference(refugeeProfile.workModePreference);
      setAvailability(refugeeProfile.availability);
      setMissingDocsDeclared(refugeeProfile.missingDocsDeclared);
      setAllowEmployerDiscovery(refugeeProfile.allowEmployerDiscovery);
      setShareRefugeeStatus(refugeeProfile.shareRefugeeStatus);
    }
  }, [account, refugeeProfile]);

  const computeCompletion = (
    nextSkillsCount: number,
    nextEduCount: number,
    nextExpCount: number,
    cvRef: string
  ) => {
    let score = 20;
    if (headline.trim().length > 3) score += 15;
    if (summary.trim().length > 20) score += 15;
    if (nextSkillsCount > 0) score += 15;
    if (nextEduCount > 0 || missingDocsDeclared) score += 10;
    if (nextExpCount > 0) score += 15;
    if (cvRef) score += 10;
    return Math.min(100, score);
  };

  const handleSaveMainProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !account) return;
    setSaving(true);
    setFeedback('');
    setErrorMsg('');

    try {
      const safeName = clampString(fullName, MAX_LENGTHS.fullName);
      const safeCountry = clampString(country, MAX_LENGTHS.country);
      const safeLang = clampString(preferredLanguage, MAX_LENGTHS.language);
      const safeHeadline = clampString(headline, MAX_LENGTHS.headline);
      const safeSummary = clampString(summary, MAX_LENGTHS.summary);
      const targetRoles = clampStringList(targetRolesInput.split(','), 10);

      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        fullName: safeName,
        country: safeCountry,
        preferredLanguage: safeLang,
        shareRefugeeStatus,
        allowEmployerDiscovery,
        updatedAt: serverTimestamp(),
      });

      const skillsSummary = clampStringList(
        skills.map((s) => s.name),
        30
      );
      const languages = clampStringList(
        [
          safeLang,
          ...skills.filter((s) => s.category === 'language').map((s) => s.name),
        ],
        15
      );

      await updateDoc(doc(db, 'profiles', firebaseUser.uid), {
        displayName: safeName,
        headline: safeHeadline,
        country: safeCountry,
        preferredLanguage: safeLang,
        isPublic: account.role === 'refugee' ? allowEmployerDiscovery : true,
        skillsSummary,
        languages,
        updatedAt: serverTimestamp(),
      });

      if (account.role === 'refugee') {
        const completion = computeCompletion(
          skills.length,
          education.length,
          workExperience.length,
          refugeeProfile?.cvFileRef || ''
        );

        await setDoc(
          doc(db, 'refugeeProfiles', firebaseUser.uid),
          {
            userId: firebaseUser.uid,
            headline: safeHeadline,
            summary: safeSummary,
            targetRoles,
            workModePreference,
            availability: clampString(availability, 80),
            missingDocsDeclared,
            allowEmployerDiscovery,
            shareRefugeeStatus,
            cvFileRef: refugeeProfile?.cvFileRef || '',
            cvFileName: refugeeProfile?.cvFileName || '',
            aiAnalysisSummary: refugeeProfile?.aiAnalysisSummary || '',
            profileCompletion: completion,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }

      await setDoc(doc(db, 'userConsents', makeSafeDocId(firebaseUser.uid, 'share_refugee_status')), {
        userId: firebaseUser.uid,
        consentType: 'share_refugee_status',
        granted: shareRefugeeStatus,
        updatedAt: serverTimestamp(),
      });

      await reloadAccountData();
      setFeedback('Profile and privacy preferences saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  const handleCvUpload = async (file: File) => {
    if (!firebaseUser || account?.role !== 'refugee') return;
    setUploadingCv(true);
    setErrorMsg('');
    setFeedback('');
    try {
      const uploaded = await uploadPrivateFile(file);
      const completion = computeCompletion(
        skills.length,
        education.length,
        workExperience.length,
        uploaded.fileRef
      );
      await updateDoc(doc(db, 'refugeeProfiles', firebaseUser.uid), {
        cvFileRef: uploaded.fileRef,
        cvFileName: uploaded.fileName,
        profileCompletion: completion,
        updatedAt: serverTimestamp(),
      });
      await reloadAccountData();
      setFeedback(`Private CV "${uploaded.fileName}" stored securely.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'CV upload failed');
    } finally {
      setUploadingCv(false);
    }
  };

  const handleDownloadOwnCv = async () => {
    if (!refugeeProfile?.cvFileRef) return;
    try {
      const blobUrl = await fetchPrivateFileBlobUrl(refugeeProfile.cvFileRef);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = refugeeProfile.cvFileName || 'cv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to download CV');
    }
  };

  const handleDeleteOwnCv = async () => {
    if (!firebaseUser || !refugeeProfile?.cvFileRef) return;
    try {
      await deletePrivateFile(refugeeProfile.cvFileRef);
      await updateDoc(doc(db, 'refugeeProfiles', firebaseUser.uid), {
        cvFileRef: '',
        cvFileName: '',
        updatedAt: serverTimestamp(),
      });
      await reloadAccountData();
      setFeedback('Private CV deleted.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to remove CV');
    }
  };

  const handleAddSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !newSkillName.trim()) return;
    try {
      await addDoc(collection(db, 'userSkills'), {
        userId: firebaseUser.uid,
        name: clampString(newSkillName, 80),
        category: newSkillCategory,
        proficiency: newSkillProficiency,
        sourceType: 'user_submitted',
        createdAt: serverTimestamp(),
      });
      setNewSkillName('');
      await loadSubRecords();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'userSkills');
    }
  };

  const handleAddEducation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !eduInst.trim() || !eduDegree.trim()) return;
    try {
      await addDoc(collection(db, 'education'), {
        userId: firebaseUser.uid,
        institution: clampString(eduInst, 160),
        degree: clampString(eduDegree, 160),
        fieldOfStudy: clampString(eduField, 160),
        country: clampString(country, 100),
        startYear: clampString(eduStart, 10),
        endYear: clampString(eduEnd, 20),
        documentMissing: eduMissingDoc,
        sourceType: 'user_submitted',
        createdAt: serverTimestamp(),
      });
      setEduInst('');
      setEduDegree('');
      setEduField('');
      setEduStart('');
      setEduEnd('');
      setEduMissingDoc(false);
      await loadSubRecords();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'education');
    }
  };

  const handleAddExperience = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !expTitle.trim() || !expCompany.trim()) return;
    try {
      await addDoc(collection(db, 'workExperience'), {
        userId: firebaseUser.uid,
        title: clampString(expTitle, 160),
        company: clampString(expCompany, 160),
        location: clampString(expLocation, 120),
        startDate: clampString(expStart, 30),
        endDate: clampString(expEnd, 30),
        description: clampString(expDesc, 2500),
        sourceType: 'user_submitted',
        createdAt: serverTimestamp(),
      });
      setExpTitle('');
      setExpCompany('');
      setExpLocation('');
      setExpStart('');
      setExpEnd('');
      setExpDesc('');
      await loadSubRecords();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'workExperience');
    }
  };

  const handleAddQualification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !qualTitle.trim() || !qualIssuer.trim()) return;
    try {
      await addDoc(collection(db, 'qualifications'), {
        userId: firebaseUser.uid,
        title: clampString(qualTitle, 160),
        issuer: clampString(qualIssuer, 160),
        country: clampString(country, 100),
        yearObtained: clampString(qualYear, 10),
        verificationStatus: 'Not Submitted',
        sourceType: 'user_submitted',
        createdAt: serverTimestamp(),
      });
      setQualTitle('');
      setQualIssuer('');
      setQualYear('');
      await loadSubRecords();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'qualifications');
    }
  };

  const handleDeleteDoc = async (col: string, id?: string) => {
    if (!id) return;
    try {
      await deleteDoc(doc(db, col, id));
      await loadSubRecords();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `${col}/${id}`);
    }
  };

  return (
    <div className="space-y-6">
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

      {/* Core Profile & Privacy */}
      <form
        onSubmit={(e) => void handleSaveMainProfile(e)}
        className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#071B49] dark:text-white">
              Professional Profile &amp; Privacy Controls
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-300">
              Your refugee status and private documents are protected by default.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#168BFF] text-white text-sm font-semibold hover:bg-[#123C94] transition-colors cursor-pointer disabled:opacity-60 min-h-[44px]"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Country of Residence</label>
            <input
              type="text"
              required
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Preferred Language</label>
            <input
              type="text"
              required
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        {account?.role === 'refugee' && (
          <>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Professional Headline</label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="e.g. Civil Engineer · Project Coordinator"
                  className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Target Roles (comma-separated)
                </label>
                <input
                  type="text"
                  value={targetRolesInput}
                  onChange={(e) => setTargetRolesInput(e.target.value)}
                  placeholder="e.g. Site Engineer, CAD Specialist"
                  className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Professional Summary</label>
              <textarea
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Summarize your core experience, strengths, and career goals..."
                className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Work Mode Preference</label>
                <select
                  value={workModePreference}
                  onChange={(e) =>
                    setWorkModePreference(e.target.value as 'remote' | 'hybrid' | 'onsite' | 'any')
                  }
                  className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3 py-2.5 text-sm"
                >
                  <option value="any">Any (Remote, Hybrid, or On-site)</option>
                  <option value="remote">Remote Only</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="onsite">On-site</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Availability</label>
                <input
                  type="text"
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value)}
                  placeholder="Immediate / 2 weeks notice"
                  className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-[#123C94] space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#123C94] dark:text-[#8DEBFF]">
                <Shield className="w-4 h-4" />
                <span>Refugee Privacy &amp; Document Pathway Settings</span>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={missingDocsDeclared}
                  onChange={(e) => setMissingDocsDeclared(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300"
                />
                <span>
                  Some of my original certificates or transcripts were lost or left behind during
                  displacement (build my profile without requiring uploaded diplomas).
                </span>
              </label>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowEmployerDiscovery}
                  onChange={(e) => setAllowEmployerDiscovery(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300"
                />
                <span>
                  Allow verified employers to view my skills and experience summary (private files
                  still require my explicit consent per job application).
                </span>
              </label>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shareRefugeeStatus}
                  onChange={(e) => setShareRefugeeStatus(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300"
                />
                <span>
                  Explicitly consent to displaying my refugee/displaced professional status to
                  verified support partners (off by default for privacy).
                </span>
              </label>
            </div>
          </>
        )}
      </form>

      {/* Private CV Vault */}
      {account?.role === 'refugee' && (
        <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
          <h3 className="font-display text-base font-bold text-[#071B49] dark:text-white mb-1">
            Private CV Vault
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-300 mb-4">
            Stored in a private access-controlled vault. Employers can only view your CV when you
            explicitly consent on a job application.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#071B49] dark:bg-[#168BFF] text-white text-xs font-semibold hover:opacity-90 cursor-pointer min-h-[44px]">
              <Upload className="w-4 h-4" />
              <span>{uploadingCv ? 'Uploading...' : 'Upload Private CV (PDF/DOCX)'}</span>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.txt"
                className="hidden"
                disabled={uploadingCv}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleCvUpload(f);
                }}
              />
            </label>

            {refugeeProfile?.cvFileRef && (
              <div className="flex items-center gap-3 px-4 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#040E27] border border-slate-200 dark:border-[#123C94] text-xs">
                <FileText className="w-4 h-4 text-[#168BFF]" />
                <span className="font-medium truncate max-w-[200px]">
                  {refugeeProfile.cvFileName}
                </span>
                <button
                  type="button"
                  onClick={() => void handleDownloadOwnCv()}
                  className="text-[#168BFF] font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteOwnCv()}
                  className="text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Skills & Language Abilities */}
      <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
        <h3 className="font-display text-base font-bold text-[#071B49] dark:text-white mb-4">
          Skills &amp; Language Abilities
        </h3>

        <form onSubmit={(e) => void handleAddSkill(e)} className="grid sm:grid-cols-4 gap-3 mb-5">
          <input
            type="text"
            required
            value={newSkillName}
            onChange={(e) => setNewSkillName(e.target.value)}
            placeholder="Skill or language (e.g. Python, Arabic C2)"
            className="sm:col-span-2 rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
          />
          <select
            value={newSkillCategory}
            onChange={(e) => setNewSkillCategory(e.target.value as UserSkill['category'])}
            className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3 py-2 text-sm"
          >
            <option value="technical">Technical</option>
            <option value="soft">Soft Skill</option>
            <option value="language">Language</option>
            <option value="domain">Domain</option>
          </select>
          <div className="flex gap-2">
            <select
              value={newSkillProficiency}
              onChange={(e) => setNewSkillProficiency(e.target.value as UserSkill['proficiency'])}
              className="flex-1 rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3 py-2 text-sm"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
              <option value="expert">Expert</option>
            </select>
            <button
              type="submit"
              aria-label="Add skill"
              className="px-3.5 py-2 rounded-xl bg-[#168BFF] text-white hover:bg-[#123C94] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </form>

        {skills.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-300">No skills added yet.</p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
            {skills.map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                <div>
                  <span className="font-semibold text-[#17233B] dark:text-white">{s.name}</span>
                  <span className="text-xs text-slate-500 dark:text-slate-300 ml-2">
                    {s.category} · {s.proficiency} · {PROVENANCE_LABELS[s.sourceType]}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteDoc('userSkills', s.id)}
                  className="text-xs text-red-600 hover:underline cursor-pointer"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Work Experience */}
      <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
        <h3 className="font-display text-base font-bold text-[#071B49] dark:text-white mb-4">
          Work Experience
        </h3>
        <form onSubmit={(e) => void handleAddExperience(e)} className="space-y-3 mb-5">
          <div className="grid sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={expTitle}
              onChange={(e) => setExpTitle(e.target.value)}
              placeholder="Role / Job Title"
              className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
            />
            <input
              type="text"
              required
              value={expCompany}
              onChange={(e) => setExpCompany(e.target.value)}
              placeholder="Employer / Organization"
              className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
            />
            <input
              type="text"
              value={expLocation}
              onChange={(e) => setExpLocation(e.target.value)}
              placeholder="Location"
              className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
            />
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={expStart}
              onChange={(e) => setExpStart(e.target.value)}
              placeholder="Start (e.g. 2020-03)"
              className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
            />
            <input
              type="text"
              value={expEnd}
              onChange={(e) => setExpEnd(e.target.value)}
              placeholder="End (e.g. 2024-08 or Present)"
              className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#168BFF] text-white text-sm font-semibold hover:bg-[#123C94] px-4 py-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Experience
            </button>
          </div>
          <textarea
            rows={2}
            value={expDesc}
            onChange={(e) => setExpDesc(e.target.value)}
            placeholder="Key responsibilities and measurable achievements..."
            className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
          />
        </form>

        {workExperience.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-300">No work experience recorded.</p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
            {workExperience.map((exp) => (
              <div key={exp.id} className="py-3 flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-[#17233B] dark:text-white">
                    {exp.title} — {exp.company}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-300">
                    {exp.startDate || 'N/A'} – {exp.endDate || 'Present'} · {exp.location || 'Remote'} ·{' '}
                    {PROVENANCE_LABELS[exp.sourceType]}
                  </p>
                  {exp.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                      {exp.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteDoc('workExperience', exp.id)}
                  className="text-xs text-red-600 hover:underline cursor-pointer shrink-0"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Education & Qualifications */}
      <section className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
          <h3 className="font-display text-base font-bold text-[#071B49] dark:text-white mb-4">
            Education History
          </h3>
          <form onSubmit={(e) => void handleAddEducation(e)} className="space-y-3 mb-4">
            <input
              type="text"
              required
              value={eduInst}
              onChange={(e) => setEduInst(e.target.value)}
              placeholder="University or Institution"
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={eduDegree}
                onChange={(e) => setEduDegree(e.target.value)}
                placeholder="Degree (e.g. B.Sc.)"
                className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
              />
              <input
                type="text"
                value={eduField}
                onChange={(e) => setEduField(e.target.value)}
                placeholder="Field of Study"
                className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={eduStart}
                onChange={(e) => setEduStart(e.target.value)}
                placeholder="Start Year"
                className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
              />
              <input
                type="text"
                value={eduEnd}
                onChange={(e) => setEduEnd(e.target.value)}
                placeholder="End Year"
                className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={eduMissingDoc}
                onChange={(e) => setEduMissingDoc(e.target.checked)}
              />
              <span>Original diploma currently unavailable</span>
            </label>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-[#168BFF] text-white text-xs font-semibold px-4 py-2.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Education
            </button>
          </form>

          <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
            {education.map((edu) => (
              <div key={edu.id} className="py-2.5 flex items-start justify-between gap-3 text-sm">
                <div>
                  <p className="font-semibold text-[#17233B] dark:text-white">
                    {edu.degree} {edu.fieldOfStudy ? `in ${edu.fieldOfStudy}` : ''}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-300">
                    {edu.institution} · {edu.startYear}–{edu.endYear} ·{' '}
                    {edu.documentMissing ? 'Document missing' : 'Document available'} ·{' '}
                    {PROVENANCE_LABELS[edu.sourceType]}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteDoc('education', edu.id)}
                  className="text-xs text-red-600 hover:underline cursor-pointer"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
          <h3 className="font-display text-base font-bold text-[#071B49] dark:text-white mb-4">
            Qualifications &amp; Certificates
          </h3>
          <form onSubmit={(e) => void handleAddQualification(e)} className="space-y-3 mb-4">
            <input
              type="text"
              required
              value={qualTitle}
              onChange={(e) => setQualTitle(e.target.value)}
              placeholder="Certificate or License Title"
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={qualIssuer}
                onChange={(e) => setQualIssuer(e.target.value)}
                placeholder="Issuing Body"
                className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
              />
              <input
                type="text"
                value={qualYear}
                onChange={(e) => setQualYear(e.target.value)}
                placeholder="Year"
                className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-[#168BFF] text-white text-xs font-semibold px-4 py-2.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Qualification
            </button>
          </form>

          <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
            {qualifications.map((q) => (
              <div key={q.id} className="py-2.5 flex items-start justify-between gap-3 text-sm">
                <div>
                  <p className="font-semibold text-[#17233B] dark:text-white">{q.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-300">
                    {q.issuer} · {q.yearObtained || 'N/A'} · {q.verificationStatus} ·{' '}
                    {PROVENANCE_LABELS[q.sourceType]}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteDoc('qualifications', q.id)}
                  className="text-xs text-red-600 hover:underline cursor-pointer"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
