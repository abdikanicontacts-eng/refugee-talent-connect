import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Mail, ShieldCheck, X } from 'lucide-react';
import { useAuth, type RegistrationPayload } from '../context/AuthContext';

interface AuthModalProps {
  initialMode: 'login' | 'register';
  onClose: () => void;
}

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

export const AuthModal: React.FC<AuthModalProps> = ({ initialMode, onClose }) => {
  const { loginWithGoogle, loginWithEmail, registerWithEmail, sendPasswordReset } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [country, setCountry] = useState('Germany');
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [role, setRole] = useState<RegistrationPayload['role']>('refugee');
  const [organizationName, setOrganizationName] = useState('');
  const [organizationType, setOrganizationType] = useState<
    'ngo' | 'community' | 'training_institution' | 'mentor_individual'
  >('mentor_individual');
  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [providerHelp, setProviderHelp] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  const handleGoogle = async () => {
    setErrorMsg('');
    setProviderHelp(false);
    setSubmitting(true);
    try {
      await loginWithGoogle();
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setProviderHelp(false);
    setSubmitting(true);

    try {
      if (mode === 'reset') {
        await sendPasswordReset(email);
        setSuccessMsg('Password reset instructions have been sent to your email address.');
        return;
      }

      if (mode === 'login') {
        await loginWithEmail(email, password);
        onClose();
        return;
      }

      if (!consentAccepted) {
        setErrorMsg('Please accept the Privacy Policy and Data Consent terms to register.');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('Password must be at least 6 characters long.');
        return;
      }

      await registerWithEmail(email, password, {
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
      setSuccessMsg(
        'Account created. Check your inbox and click the verification link before signing in.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication error';
      if (msg.includes('operation-not-allowed')) {
        setProviderHelp(true);
        setErrorMsg(
          'Email/Password sign-in is not yet enabled in Firebase Console. Use Google Sign-In below or enable Email/Password in Firebase Console.'
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] p-6 sm:p-8 shadow-xl my-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="font-display text-xl font-bold text-[#071B49] dark:text-white">
              {mode === 'login'
                ? 'Sign in to Refugee Talent Connect'
                : mode === 'register'
                ? 'Create Your Account'
                : 'Reset Your Password'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
              Your Skills. Your Future. Your Opportunity.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-[#123C94]/40 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Google Sign-In */}
        <button
          type="button"
          disabled={submitting}
          onClick={() => void handleGoogle()}
          className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-xl bg-[#071B49] dark:bg-[#168BFF] text-white text-sm font-semibold hover:bg-[#123C94] transition-colors cursor-pointer disabled:opacity-60 min-h-[44px]"
        >
          <ShieldCheck className="w-4 h-4 text-[#E8C66A]" />
          Continue with Google
        </button>

        <div className="flex items-center gap-3 my-5">
          <div className="h-px flex-1 bg-slate-200 dark:bg-[#123C94]" />
          <span className="text-xs text-slate-500 dark:text-slate-300">or use email</span>
          <div className="h-px flex-1 bg-slate-200 dark:bg-[#123C94]" />
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-3.5 text-xs text-red-700 dark:text-red-200 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p>{errorMsg}</p>
              {providerHelp && (
                <p className="mt-1.5 text-[11px] text-red-600 dark:text-red-300">
                  Firebase Console setup: Open Authentication → Sign-in method → Enable
                  Email/Password and Save.
                </p>
              )}
            </div>
          </div>
        )}

        {successMsg && (
          <div className="mb-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <p>{successMsg}</p>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#168BFF]"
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
                    className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#168BFF]"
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
                    className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#168BFF]"
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Account Type
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as RegistrationPayload['role'])}
                  className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#168BFF]"
                >
                  <option value="refugee">Refugee / Skilled Professional</option>
                  <option value="community">Community Member / Mentor / NGO</option>
                  <option value="employer">Employer / Recruiter</option>
                </select>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Administrator access is assigned strictly by existing platform administrators.
                </p>
              </div>

              {role === 'community' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Organization or Mentor Name
                    </label>
                    <input
                      type="text"
                      required
                      value={organizationName}
                      onChange={(e) => setOrganizationName(e.target.value)}
                      placeholder="e.g. Talent Bridge NGO"
                      className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#168BFF]"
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
                      className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#168BFF]"
                    >
                      <option value="mentor_individual">Individual Mentor</option>
                      <option value="ngo">NGO / Humanitarian Partner</option>
                      <option value="training_institution">Training Institution</option>
                      <option value="community">Community Group</option>
                    </select>
                  </div>
                </div>
              )}

              {role === 'employer' && (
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
                      placeholder="Registered legal name"
                      className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#168BFF]"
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
                      placeholder="e.g. Software, Healthcare"
                      className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#168BFF]"
                    />
                  </div>
                </div>
              )}
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.org"
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#168BFF]"
            />
          </div>

          {mode !== 'reset' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#168BFF]"
              />
            </div>
          )}

          {mode === 'register' && (
            <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={consentAccepted}
                onChange={(e) => setConsentAccepted(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-[#168BFF] focus:ring-[#168BFF]"
              />
              <span>
                I consent to the secure processing of my professional profile. Refugee status and
                private documents are never disclosed publicly without explicit permission.
              </span>
            </label>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#168BFF] text-white text-sm font-semibold hover:bg-[#123C94] transition-colors cursor-pointer disabled:opacity-60 min-h-[44px]"
          >
            <Mail className="w-4 h-4" />
            {submitting
              ? 'Processing...'
              : mode === 'login'
              ? 'Sign In'
              : mode === 'register'
              ? 'Create Account'
              : 'Send Reset Link'}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-slate-200 dark:border-[#123C94] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
          {mode === 'login' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className="text-[#168BFF] font-semibold hover:underline cursor-pointer"
              >
                Need an account? Register
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('reset');
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className="hover:text-[#168BFF] cursor-pointer"
              >
                Forgot password?
              </button>
            </>
          )}
          {mode !== 'login' && (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className="text-[#168BFF] font-semibold hover:underline cursor-pointer"
            >
              Already have an account? Sign In
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
