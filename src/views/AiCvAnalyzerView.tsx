import React, { useState } from 'react';
import { CheckCircle2, FileSearch, Sparkles, Upload } from 'lucide-react';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { analyzeCvRequest, type CvAnalysisResponse } from '../lib/api';
import { clampString, db, handleFirestoreError, OperationType } from '../lib/firebase';

export const AiCvAnalyzerView: React.FC = () => {
  const { firebaseUser, account, reloadAccountData } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [cvText, setCvText] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<CvAnalysisResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  // Editable review state before committing to Firestore
  const [reviewedSummary, setReviewedSummary] = useState('');
  const [selectedTechSkills, setSelectedTechSkills] = useState<string[]>([]);
  const [selectedSoftSkills, setSelectedSoftSkills] = useState<string[]>([]);
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([]);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file && !cvText.trim()) {
      setErrorMsg('Upload a PDF or DOCX CV file, or paste your CV text below.');
      return;
    }
    setAnalyzing(true);
    setErrorMsg('');
    setSavedMsg('');
    try {
      const response = await analyzeCvRequest({
        file: file || undefined,
        cvText: cvText.trim() || undefined,
        targetRole: targetRole.trim() || undefined,
      });
      setResult(response);
      setReviewedSummary(response.analysis.professionalSummary || '');
      setSelectedTechSkills(response.analysis.technicalSkills || []);
      setSelectedSoftSkills(response.analysis.softSkills || []);
      setSelectedLanguages(response.analysis.languages || []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'CV analysis failed');
    } finally {
      setAnalyzing(false);
    }
  };

  const toggleItem = (list: string[], setList: (v: string[]) => void, item: string) => {
    if (list.includes(item)) {
      setList(list.filter((i) => i !== item));
    } else {
      setList([...list, item]);
    }
  };

  const handleSaveReviewedResults = async () => {
    if (!firebaseUser || !result) return;
    setSaving(true);
    setErrorMsg('');
    setSavedMsg('');
    try {
      const allSkillsToSave = [
        ...selectedTechSkills.map((name) => ({ name, category: 'technical' as const })),
        ...selectedSoftSkills.map((name) => ({ name, category: 'soft' as const })),
        ...selectedLanguages.map((name) => ({ name, category: 'language' as const })),
      ];

      await Promise.all([
        ...allSkillsToSave.map((item) =>
          addDoc(collection(db, 'userSkills'), {
            userId: firebaseUser.uid,
            name: clampString(item.name, 80),
            category: item.category,
            proficiency: 'intermediate',
            sourceType: 'ai_extracted',
            createdAt: serverTimestamp(),
          })
        ),
        ...result.analysis.education.map((edu) =>
          addDoc(collection(db, 'education'), {
            userId: firebaseUser.uid,
            institution: clampString(edu.institution || 'Institution', 160),
            degree: clampString(edu.degree || 'Program', 160),
            fieldOfStudy: clampString(edu.fieldOfStudy || '', 160),
            country: clampString(edu.country || account?.country || '', 100),
            startYear: clampString(edu.startYear || '', 10),
            endYear: clampString(edu.endYear || '', 20),
            documentMissing: false,
            sourceType: 'ai_extracted',
            createdAt: serverTimestamp(),
          })
        ),
        ...result.analysis.workExperience.map((exp) =>
          addDoc(collection(db, 'workExperience'), {
            userId: firebaseUser.uid,
            title: clampString(exp.title || 'Role', 160),
            company: clampString(exp.company || 'Organization', 160),
            location: clampString(exp.location || '', 120),
            startDate: clampString(exp.startDate || '', 30),
            endDate: clampString(exp.endDate || '', 30),
            description: clampString(exp.description || '', 2500),
            sourceType: 'ai_extracted',
            createdAt: serverTimestamp(),
          })
        ),
        ...result.analysis.certifications.map((cert) =>
          addDoc(collection(db, 'qualifications'), {
            userId: firebaseUser.uid,
            title: clampString(cert.title || 'Certificate', 160),
            issuer: clampString(cert.issuer || 'Issuer', 160),
            country: clampString(account?.country || '', 100),
            yearObtained: clampString(cert.yearObtained || '', 10),
            verificationStatus: 'Not Submitted',
            sourceType: 'ai_extracted',
            createdAt: serverTimestamp(),
          })
        ),
      ]);

      if (account?.role === 'refugee') {
        await updateDoc(doc(db, 'refugeeProfiles', firebaseUser.uid), {
          summary: clampString(reviewedSummary, 3000),
          aiAnalysisSummary: clampString(
            `Recommended careers: ${result.analysis.recommendedCareers.join(', ')}`,
            4000
          ),
          updatedAt: serverTimestamp(),
        });
      }

      await reloadAccountData();
      setSavedMsg(
        'Reviewed AI-extracted skills, education, and work experience saved to your profile with AI-Extracted provenance.'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'aiCvSave');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
        <div className="flex items-center gap-2 text-[#168BFF] dark:text-[#8DEBFF] text-xs font-semibold mb-1">
          <Sparkles className="w-4 h-4" />
          <span>Powered by Gemini AI (Server-Side)</span>
        </div>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-[#071B49] dark:text-white mb-2">
          AI CV Analyzer &amp; Career Advisor
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mb-5">
          Upload a PDF or DOCX CV (or paste text) to extract factual skills, qualifications,
          transferable skills, training recommendations, and interview questions. You review and
          approve every item before it is saved.
        </p>

        {errorMsg && (
          <div className="mb-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-3.5 text-sm text-red-700 dark:text-red-200">
            {errorMsg}
          </div>
        )}

        <form onSubmit={(e) => void handleAnalyze(e)} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Upload CV (PDF, DOCX, or TXT)
              </label>
              <label className="flex items-center gap-3 px-4 py-3 rounded-xl border border-dashed border-slate-300 dark:border-[#123C94] bg-[#F5F7FA] dark:bg-[#040E27] cursor-pointer hover:border-[#168BFF]">
                <Upload className="w-4 h-4 text-[#168BFF] shrink-0" />
                <span className="text-xs text-slate-700 dark:text-slate-200 truncate">
                  {file ? file.name : 'Choose PDF or DOCX file...'}
                </span>
                <input
                  type="file"
                  accept=".pdf,.docx,.txt"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Target Role or Industry (optional)
              </label>
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g. Data Analyst, Healthcare Coordinator"
                className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">
              Or Paste Resume / Experience Text
            </label>
            <textarea
              rows={5}
              value={cvText}
              onChange={(e) => setCvText(e.target.value)}
              placeholder="Paste your CV text or summarize your previous work experience and education..."
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={analyzing}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#168BFF] text-white text-sm font-semibold hover:bg-[#123C94] transition-colors cursor-pointer disabled:opacity-60 min-h-[44px]"
          >
            <FileSearch className="w-4 h-4" />
            {analyzing ? 'Analyzing CV with Gemini...' : 'Analyze CV'}
          </button>
        </form>
      </section>

      {result && (
        <section className="space-y-6">
          <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#071B49] dark:text-white">
                  Review Extracted Profile Before Saving
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-300 mt-0.5">
                  {result.disclaimer}
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveReviewedResults()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#071B49] dark:bg-[#168BFF] text-white text-sm font-semibold hover:opacity-90 cursor-pointer disabled:opacity-60 shrink-0 min-h-[44px]"
              >
                <CheckCircle2 className="w-4 h-4 text-[#E8C66A]" />
                {saving ? 'Saving...' : 'Save Reviewed Items to Profile'}
              </button>
            </div>

            {savedMsg && (
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 text-sm text-emerald-800 dark:text-emerald-200">
                {savedMsg}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Generated Professional Summary (Editable)
              </label>
              <textarea
                rows={3}
                value={reviewedSummary}
                onChange={(e) => setReviewedSummary(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-[#F5F7FA] dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid md:grid-cols-3 gap-5">
              <div>
                <p className="text-xs font-semibold text-[#123C94] dark:text-[#8DEBFF] mb-2">
                  Technical Skills (click to include/exclude)
                </p>
                <div className="flex flex-wrap gap-2">
                  {result.analysis.technicalSkills.map((skill) => {
                    const active = selectedTechSkills.includes(skill);
                    return (
                      <button
                        key={skill}
                        type="button"
                        onClick={() => toggleItem(selectedTechSkills, setSelectedTechSkills, skill)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer ${
                          active
                            ? 'bg-[#168BFF] text-white border-[#168BFF]'
                            : 'bg-white dark:bg-[#040E27] text-slate-600 dark:text-slate-300 border-slate-300 dark:border-[#123C94]'
                        }`}
                      >
                        {skill}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-[#123C94] dark:text-[#8DEBFF] mb-2">
                  Soft Skills
                </p>
                <div className="flex flex-wrap gap-2">
                  {result.analysis.softSkills.map((skill) => {
                    const active = selectedSoftSkills.includes(skill);
                    return (
                      <button
                        key={skill}
                        type="button"
                        onClick={() => toggleItem(selectedSoftSkills, setSelectedSoftSkills, skill)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer ${
                          active
                            ? 'bg-[#168BFF] text-white border-[#168BFF]'
                            : 'bg-white dark:bg-[#040E27] text-slate-600 dark:text-slate-300 border-slate-300 dark:border-[#123C94]'
                        }`}
                      >
                        {skill}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-[#123C94] dark:text-[#8DEBFF] mb-2">
                  Languages Identified
                </p>
                <div className="flex flex-wrap gap-2">
                  {result.analysis.languages.map((lang) => {
                    const active = selectedLanguages.includes(lang);
                    return (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => toggleItem(selectedLanguages, setSelectedLanguages, lang)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer ${
                          active
                            ? 'bg-[#168BFF] text-white border-[#168BFF]'
                            : 'bg-white dark:bg-[#040E27] text-slate-600 dark:text-slate-300 border-slate-300 dark:border-[#123C94]'
                        }`}
                      >
                        {lang}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-6 pt-4 border-t border-slate-200 dark:border-[#123C94]">
              <div>
                <h3 className="text-sm font-bold mb-2">Extracted Work Experience</h3>
                {result.analysis.workExperience.length === 0 ? (
                  <p className="text-xs text-slate-500">None extracted.</p>
                ) : (
                  <ul className="space-y-2 text-xs">
                    {result.analysis.workExperience.map((w, i) => (
                      <li key={i} className="pb-2 border-b border-slate-100 dark:border-[#123C94]">
                        <p className="font-semibold">
                          {w.title} — {w.company}
                        </p>
                        <p className="text-slate-500 dark:text-slate-300">
                          {w.startDate} – {w.endDate} · {w.location}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h3 className="text-sm font-bold mb-2">Extracted Education &amp; Certifications</h3>
                {result.analysis.education.length === 0 &&
                result.analysis.certifications.length === 0 ? (
                  <p className="text-xs text-slate-500">None extracted.</p>
                ) : (
                  <ul className="space-y-2 text-xs">
                    {result.analysis.education.map((edu, i) => (
                      <li key={`edu-${i}`} className="pb-2 border-b border-slate-100 dark:border-[#123C94]">
                        <p className="font-semibold">{edu.degree}</p>
                        <p className="text-slate-500 dark:text-slate-300">
                          {edu.institution} · {edu.startYear}–{edu.endYear}
                        </p>
                      </li>
                    ))}
                    {result.analysis.certifications.map((cert, i) => (
                      <li key={`cert-${i}`} className="pb-2 border-b border-slate-100 dark:border-[#123C94]">
                        <p className="font-semibold">{cert.title}</p>
                        <p className="text-slate-500 dark:text-slate-300">
                          {cert.issuer} · {cert.yearObtained}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          {/* Career Guidance & Interview Prep */}
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-4">
              <h3 className="font-display text-base font-bold text-[#071B49] dark:text-white">
                Career Recommendations &amp; Skills Gaps
              </h3>
              <div>
                <p className="text-xs font-semibold text-[#168BFF] mb-1">Transferable Skills</p>
                <p className="text-sm text-slate-700 dark:text-slate-200">
                  {result.analysis.transferableSkills.join(' · ') || 'None identified'}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#168BFF] mb-1">Recommended Careers</p>
                <p className="text-sm text-slate-700 dark:text-slate-200">
                  {result.analysis.recommendedCareers.join(' · ') || 'None identified'}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#168BFF] mb-1">Skills Gaps to Address</p>
                <ul className="list-disc pl-5 text-xs space-y-1 text-slate-600 dark:text-slate-300">
                  {result.analysis.skillsGaps.map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#168BFF] mb-1">Recommended Training</p>
                <ul className="list-disc pl-5 text-xs space-y-1 text-slate-600 dark:text-slate-300">
                  {result.analysis.recommendedTraining.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#168BFF] mb-1">
                  CV Formatting Improvements
                </p>
                <ul className="list-disc pl-5 text-xs space-y-1 text-slate-600 dark:text-slate-300">
                  {result.analysis.formattingImprovements.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-4">
              <h3 className="font-display text-base font-bold text-[#071B49] dark:text-white">
                Tailored Interview Preparation Questions
              </h3>
              <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
                {result.analysis.interviewQuestions.map((q, i) => (
                  <div key={i} className="py-3">
                    <p className="text-xs font-semibold text-[#168BFF] mb-1">{q.focusArea}</p>
                    <p className="text-sm font-semibold text-[#17233B] dark:text-white mb-1">
                      {q.question}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{q.sampleGuidance}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
