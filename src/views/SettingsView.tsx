import React, { useState } from 'react';
import { Download, Lock, Moon, Shield, Sun, Trash2 } from 'lucide-react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { db, makeSafeDocId } from '../lib/firebase';
import { PWAInstallButton } from '../components/PWAInstallButton';

export const SettingsView: React.FC = () => {
  const {
    firebaseUser,
    account,
    refugeeProfile,
    reloadAccountData,
    exportMyData,
    deleteMyAccount,
  } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [shareRefugeeStatus, setShareRefugeeStatus] = useState(
    account?.shareRefugeeStatus ?? false
  );
  const [allowEmployerDiscovery, setAllowEmployerDiscovery] = useState(
    account?.allowEmployerDiscovery ?? true
  );
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSavePrivacy = async () => {
    if (!firebaseUser) return;
    setSaving(true);
    setErrorMsg('');
    setFeedback('');
    try {
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        shareRefugeeStatus,
        allowEmployerDiscovery,
        updatedAt: serverTimestamp(),
      });

      if (refugeeProfile) {
        await updateDoc(doc(db, 'refugeeProfiles', firebaseUser.uid), {
          shareRefugeeStatus,
          allowEmployerDiscovery,
          updatedAt: serverTimestamp(),
        });
      }

      await updateDoc(doc(db, 'profiles', firebaseUser.uid), {
        isPublic: account?.role === 'refugee' ? allowEmployerDiscovery : true,
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);

      await Promise.all([
        setDoc(doc(db, 'userConsents', makeSafeDocId(firebaseUser.uid, 'share_refugee_status')), {
          userId: firebaseUser.uid,
          consentType: 'share_refugee_status',
          granted: shareRefugeeStatus,
          updatedAt: serverTimestamp(),
        }),
        setDoc(doc(db, 'userConsents', makeSafeDocId(firebaseUser.uid, 'public_profile')), {
          userId: firebaseUser.uid,
          consentType: 'public_profile',
          granted: allowEmployerDiscovery,
          updatedAt: serverTimestamp(),
        }),
      ]);

      await reloadAccountData();
      setFeedback('Privacy and consent preferences saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update privacy settings');
    } finally {
      setSaving(false);
    }
  };

  const handleExportData = async () => {
    setErrorMsg('');
    try {
      const data = await exportMyData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rtc-personal-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setFeedback('Personal data archive downloaded.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to export data');
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== 'DELETE') return;
    setSaving(true);
    setErrorMsg('');
    try {
      await deleteMyAccount();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Recent sign-in required before deleting account. Sign out, sign back in, and retry.'
      );
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
        <div className="flex items-center gap-2 text-[#168BFF] dark:text-[#8DEBFF] text-xs font-semibold mb-1">
          <Lock className="w-4 h-4" />
          <span>Data Protection &amp; Account Controls</span>
        </div>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-[#071B49] dark:text-white">
          Privacy, Appearance &amp; Security
        </h1>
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

      {/* Privacy & Consent */}
      <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-base font-bold flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#168BFF]" />
          Consent &amp; Visibility Controls
        </h2>
        <label className="flex items-start gap-3 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={allowEmployerDiscovery}
            onChange={(e) => setAllowEmployerDiscovery(e.target.checked)}
            className="mt-1 rounded border-slate-300 text-[#168BFF]"
          />
          <span>
            Allow verified employers to discover my professional skills and headline in the talent
            directory.
          </span>
        </label>
        <label className="flex items-start gap-3 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={shareRefugeeStatus}
            onChange={(e) => setShareRefugeeStatus(e.target.checked)}
            className="mt-1 rounded border-slate-300 text-[#168BFF]"
          />
          <span>
            Share refugee / displaced status context in inclusive hiring programs (never visible
            publicly unless enabled).
          </span>
        </label>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSavePrivacy()}
          className="px-5 py-2.5 rounded-xl bg-[#168BFF] text-white text-xs font-semibold hover:bg-[#123C94] cursor-pointer disabled:opacity-60 min-h-[44px]"
        >
          {saving ? 'Saving...' : 'Save Privacy Preferences'}
        </button>
      </section>

      {/* Appearance & PWA */}
      <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold">Theme &amp; App Installation</h2>
          <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
            Switch between light and dark display modes or install Refugee Talent Connect as an app.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-[#123C94] text-xs font-semibold cursor-pointer min-h-[44px]"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          </button>
          <PWAInstallButton />
        </div>
      </section>

      {/* Data Export & Account Deletion */}
      <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-base font-bold">Data Portability &amp; Deletion</h2>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleExportData()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-[#123C94] text-xs font-semibold hover:bg-slate-50 dark:hover:bg-[#123C94]/40 cursor-pointer min-h-[44px]"
          >
            <Download className="w-4 h-4" />
            Export My Data (JSON)
          </button>
          <button
            type="button"
            onClick={() => setShowDeleteModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-300 text-red-600 text-xs font-semibold hover:bg-red-50 cursor-pointer min-h-[44px]"
          >
            <Trash2 className="w-4 h-4" />
            Delete Account Permanently
          </button>
        </div>
      </section>

      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 shadow-xl space-y-4">
            <h3 className="font-display text-lg font-bold text-red-600">Confirm Account Deletion</h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              This permanently removes your Refugee Talent Connect account and profile records. Type{' '}
              <span className="font-mono font-bold">DELETE</span> to confirm.
            </p>
            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="Type DELETE"
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteConfirmText !== 'DELETE' || saving}
                onClick={() => void handleDeleteAccount()}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Deleting...' : 'Delete Forever'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
