import React, { useState } from 'react';
import { CheckCircle2, LogOut, MailCheck, RefreshCw } from 'lucide-react';
import { useAuth, type RegistrationPayload } from '../context/AuthContext';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../types';

const COUNTRIES = [
  'Germany',
  'United Kingdom',
  'Canada',
  'United States',
  'Netherlands',
  'Sweden',
  'Jordan',
  'Kenya',
  'Australia',
  'France',
  'Turkey',
  'Uganda',
  'Other',
];

const LANGUAGES = [
  'English',
  'Arabic',
  'French',
  'German',
  'Spanish',
  'Ukrainian',
  'Dari / Persian',
  'Swahili',
  'Turkish',
  'Other',
];

export const OnboardingSetup: React.FC = () => {
  const {
    firebaseUser,
    pendingRegistration,
    completeOnboarding,
    resendVerificationEmail,
    refreshAuthUser,
    logout,
  } = useAuth();

  const [fullName, setFullName] = useState(
    pendingRegistration?.fullName || firebaseUser?.displayName || ''
  );
  const [country, setCountry] = useState(pendingRegistration?.country || 'Germany');
  const [preferredLanguage, setPreferredLanguage] = useState(
    pendingRegistration?.preferredLanguage || 'English'
  );
  const [role, setRole] = useState<RegistrationPayload['role']>(
    pendingRegistration?.role || 'refugee'
  );
  const [organizationName, setOrganizationName] = useState(
    pendingRegistration?.organizationName || ''
  );
  const [organizationType, setOrganizationType] = useState<
    'ngo' | 'community' | 'training_institution' | 'mentor_individual'
  >(pendingRegistration?.organizationType || 'mentor_individual');
  const [companyName, setCompanyName] = useState(pendingRegistration?.companyName || '');
  const [industry, setIndustry] = useState(pendingRegistration?.industry || '');
  const [consentAccepted, setConsentAccepted] = useState(
    pendingRegistration?.consentAccepted ?? true
  );
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!firebaseUser) return null;

  if (!firebaseUser.emailVerified) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#040E27] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-3 text-[#168BFF] mb-4">
            <MailCheck className="w-7 h-7" />
            <h1 className="font-display text-xl font-bold text-[#071B49] dark:text-white">
              Verify Your Email Address
            </h1>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
            We sent a verification link to <strong>{firebaseUser.email}</strong>. Verify your
            email to activate secure access to Refugee Talent Connect.
          </p>
          {statusMsg && (
            <p className="text-xs text-emerald-700 dark:text-emerald-300 mb-4">{statusMsg}</p>
          )}
          <div className="space-y-3">
            <button
              type="button"
              onClick={async () => {
                setStatusMsg('');
                await refreshAuthUser();
              }}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#168BFF] text-white text-sm font-semibold hover:bg-[#123C94] cursor-pointer min-h-[44px]"
            >
              <RefreshCw className="w-4 h-4" />
              I Verified My Email — Continue
            </button>
            <button
              type="button"
              onClick={async () => {
                await resendVerificationEmail();
                setStatusMsg('Verification email resent. Check your inbox or spam folder.');
              }}
              className="w-full py-2.5 px-4 rounded-xl border border-slate-300 dark:border-[#123C94] text-sm font-semibold text-[#17233B] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#123C94]/40 cursor-pointer min-h-[44px]"
            >
              Resend Verification Email
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="w-full inline-flex items-center justify-center gap-2 py-2 text-xs text-slate-500 hover:text-red-600 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isBootstrappedAdmin = firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consentAccepted) {
      setErrorMsg('Please accept the data protection and privacy terms to proceed.');
      return;
    }
    setErrorMsg('');
    setSaving(true);
    try {
      await completeOnboarding({
        fullName,
        country,
        preferredLanguage,
        role,
        organizationName,
        organizationType,
        companyName,
        industry,
        consentAccepted,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create account profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#040E27] flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#071B49] dark:text-white">
              Complete Your Profile
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
              Signed in as {firebaseUser.email}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="text-xs text-slate-500 hover:text-red-600 inline-flex items-center gap-1 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>

        {isBootstrappedAdmin && (
          <div className="mb-4 rounded-xl bg-[#071B49] text-white p-3.5 text-xs flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[#E8C66A] shrink-0" />
            <span>
              Your account ({firebaseUser.email}) is authorized for Platform Administrator access.
            </span>
          </div>
        )}

        {errorMsg && (
          <div className="mb-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-3 text-xs text-red-700 dark:text-red-200">
            {errorMsg}
          </div>
        )}

        <form onSubmit={(e) => void handleComplete(e)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Country of Residence
              </label>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3 py-2.5 text-sm"
              >
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Preferred Language
              </label>
              <select
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3 py-2.5 text-sm"
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!isBootstrappedAdmin && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Account Type
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as RegistrationPayload['role'])}
                className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3 py-2.5 text-sm"
              >
                <option value="refugee">Refugee / Skilled Professional</option>
                <option value="community">Community Member / Mentor / NGO</option>
                <option value="employer">Employer / Recruiter</option>
              </select>
            </div>
          )}

          {!isBootstrappedAdmin && role === 'community' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Organization / Mentor Title
                </label>
                <input
                  type="text"
                  required
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  placeholder="Organization or full name"
                  className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Partner Type
                </label>
                <select
                  value={organizationType}
                  onChange={(e) =>
                    setOrganizationType(
                      e.target.value as
                        | 'ngo'
                        | 'community'
                        | 'training_institution'
                        | 'mentor_individual'
                    )
                  }
                  className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3 py-2.5 text-sm"
                >
                  <option value="mentor_individual">Individual Mentor</option>
                  <option value="ngo">NGO / Humanitarian Partner</option>
                  <option value="training_institution">Training Institution</option>
                  <option value="community">Community Group</option>
                </select>
              </div>
            </div>
          )}

          {!isBootstrappedAdmin && role === 'employer' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Company Name
                </label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Registered company name"
                  className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Industry
                </label>
                <input
                  type="text"
                  required
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  placeholder="e.g. Engineering, Healthcare"
                  className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>
          )}

          <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={consentAccepted}
              onChange={(e) => setConsentAccepted(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-[#168BFF]"
            />
            <span>
              I accept the privacy terms. My sensitive immigration documents and CVs stay private
              unless I explicitly share them.
            </span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 rounded-xl bg-[#168BFF] text-white text-sm font-semibold hover:bg-[#123C94] transition-colors cursor-pointer disabled:opacity-60 min-h-[44px]"
          >
            {saving ? 'Saving Profile...' : 'Continue to Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
};
