import React, { useCallback, useEffect, useState } from 'react';
import { Award, CheckCircle2, Download, FileCheck, ShieldAlert, Upload } from 'lucide-react';
import {
  addDoc,
  collection,
  getDocs,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { fetchPrivateFileBlobUrl, uploadPrivateFile } from '../lib/api';
import { clampString, db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { CredentialDocumentItem, CredentialReviewItem } from '../types';

export const CredentialCenterView: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [documents, setDocuments] = useState<CredentialDocumentItem[]>([]);
  const [reviews, setReviews] = useState<CredentialReviewItem[]>([]);
  const [title, setTitle] = useState('');
  const [documentType, setDocumentType] =
    useState<CredentialDocumentItem['documentType']>('degree');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = useCallback(async () => {
    if (!firebaseUser) return;
    try {
      const [docsSnap, revSnap] = await Promise.all([
        getDocs(
          query(collection(db, 'credentialDocuments'), where('userId', '==', firebaseUser.uid))
        ),
        getDocs(
          query(collection(db, 'credentialReviews'), where('userId', '==', firebaseUser.uid))
        ),
      ]);
      setDocuments(
        docsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as CredentialDocumentItem) }))
      );
      setReviews(
        revSnap.docs.map((d) => ({ id: d.id, ...(d.data() as CredentialReviewItem) }))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'credentialDocuments');
    }
  }, [firebaseUser]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSubmitCredential = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !title.trim()) return;
    setSubmitting(true);
    setErrorMsg('');
    setFeedback('');

    try {
      let fileRef = '';
      let fileName = '';
      if (file) {
        const uploaded = await uploadPrivateFile(file);
        fileRef = uploaded.fileRef;
        fileName = uploaded.fileName;
      }

      await addDoc(collection(db, 'credentialDocuments'), {
        userId: firebaseUser.uid,
        title: clampString(title, 160),
        documentType,
        fileRef,
        fileName,
        status: 'Submitted',
        notes: clampString(notes, 1500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setTitle('');
      setNotes('');
      setFile(null);
      setFeedback('Credential review request submitted securely.');
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit credential');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownload = async (docItem: CredentialDocumentItem) => {
    if (!docItem.fileRef) return;
    try {
      const url = await fetchPrivateFileBlobUrl(docItem.fileRef);
      const a = document.createElement('a');
      a.href = url;
      a.download = docItem.fileName || 'credential';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to retrieve private document');
    }
  };

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
        <div className="flex items-center gap-2 text-[#168BFF] dark:text-[#8DEBFF] text-xs font-semibold mb-1">
          <Award className="w-4 h-4" />
          <span>Credential Recognition &amp; Alternative Assessment</span>
        </div>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-[#071B49] dark:text-white mb-2">
          Credential Recognition Center
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Submit degrees, transcripts, licenses, or request an alternative skills assessment if
          original papers were lost during displacement. We clearly separate user-submitted records,
          manual reviews, and official verification by authorized institutions—we never claim
          government accreditation without authorized confirmation.
        </p>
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

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Submission Form */}
        <form
          onSubmit={(e) => void handleSubmitCredential(e)}
          className="lg:col-span-5 bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-4 h-fit"
        >
          <h2 className="font-display text-base font-bold text-[#071B49] dark:text-white">
            Submit Credential or Assessment Request
          </h2>

          <div>
            <label className="block text-xs font-semibold mb-1">Qualification Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. B.Sc. Electrical Engineering or Alternative Assessment"
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Document / Pathway Type</label>
            <select
              value={documentType}
              onChange={(e) =>
                setDocumentType(e.target.value as CredentialDocumentItem['documentType'])
              }
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3 py-2.5 text-sm"
            >
              <option value="degree">University Degree</option>
              <option value="transcript">Academic Transcript</option>
              <option value="certificate">Professional Certificate</option>
              <option value="license">Practicing License</option>
              <option value="alternative_assessment">
                Alternative Skills Assessment (No Paper Copy)
              </option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              Supporting Document (Optional, stored privately)
            </label>
            <label className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-dashed border-slate-300 dark:border-[#123C94] bg-[#F5F7FA] dark:bg-[#040E27] text-xs cursor-pointer hover:border-[#168BFF]">
              <Upload className="w-4 h-4 text-[#168BFF] shrink-0" />
              <span className="truncate">{file ? file.name : 'Upload PDF, DOCX, PNG, or JPG'}</span>
              <input
                type="file"
                accept=".pdf,.docx,.png,.jpg,.jpeg"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              Issuing Institution, Country &amp; Context Notes
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Include issuing university/body, graduation year, or note if original papers are missing..."
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-[#168BFF] text-white text-sm font-semibold hover:bg-[#123C94] cursor-pointer disabled:opacity-60 min-h-[44px]"
          >
            {submitting ? 'Submitting...' : 'Submit for Review'}
          </button>
        </form>

        {/* Verification Tracking */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
            <h2 className="font-display text-base font-bold text-[#071B49] dark:text-white mb-4">
              Verification Tracking
            </h2>
            {documents.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-300">
                No credential review requests submitted yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
                {documents.map((docItem) => {
                  const relatedReview = reviews.find((r) => r.documentId === docItem.id);
                  return (
                    <div key={docItem.id} className="py-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-[#17233B] dark:text-white">
                            {docItem.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-300 capitalize">
                            {docItem.documentType.replace('_', ' ')} · User-Submitted
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-[#123C94] dark:text-[#8DEBFF] inline-flex items-center gap-1">
                          <FileCheck className="w-3.5 h-3.5" />
                          {docItem.status}
                        </span>
                      </div>

                      {docItem.notes && (
                        <p className="text-xs text-slate-600 dark:text-slate-300">{docItem.notes}</p>
                      )}

                      {docItem.fileRef && (
                        <button
                          type="button"
                          onClick={() => void handleDownload(docItem)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#168BFF] hover:underline cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download Private Attachment ({docItem.fileName})
                        </button>
                      )}

                      {relatedReview && (
                        <div className="mt-2 p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#040E27] border border-slate-200 dark:border-[#123C94] text-xs space-y-1">
                          <p className="font-semibold text-[#071B49] dark:text-white">
                            Reviewer Guidance ({relatedReview.status}):
                          </p>
                          <p className="text-slate-600 dark:text-slate-300">
                            {relatedReview.guidance}
                          </p>
                          {relatedReview.bridgingRecommendation && (
                            <p className="text-[#123C94] dark:text-[#8DEBFF]">
                              Bridging recommendation: {relatedReview.bridgingRecommendation}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-3">
            <h3 className="font-display text-base font-bold text-[#071B49] dark:text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#E8C66A]" />
              Assessment Pathways When Documents Are Missing
            </h3>
            <ul className="list-disc pl-5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 space-y-1.5">
              <li>
                <strong>UNESCO Qualifications Passport / ENIC-NARIC:</strong> Structured interviews
                and competency verification for refugees lacking physical diplomas.
              </li>
              <li>
                <strong>Bridging Courses &amp; Micro-Credentials:</strong> Complete verified partner
                assessments in the Learning Center to demonstrate current applied competence.
              </li>
              <li>
                <strong>Transparent Provenance:</strong> Employer profiles clearly distinguish
                self-declared experience from institutionally verified credentials.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
