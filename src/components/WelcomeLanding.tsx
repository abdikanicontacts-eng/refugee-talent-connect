import React from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  Compass,
  Globe,
  Moon,
  ShieldCheck,
  Sun,
  Users,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { PWAInstallButton } from './PWAInstallButton';

interface WelcomeLandingProps {
  onOpenAuth: (mode: 'login' | 'register') => void;
}

export const WelcomeLanding: React.FC<WelcomeLandingProps> = ({ onOpenAuth }) => {
  const { theme, toggleTheme } = useTheme();

  const onboardingSteps = [
    {
      num: '01.',
      title: 'Find Employment',
      description:
        'Connect directly with verified employers publishing remote, hybrid, and on-site roles matched to your real expertise.',
      icon: Briefcase,
    },
    {
      num: '02.',
      title: 'Validate Your Skills',
      description:
        'Use AI CV analysis to structure your experience and request formal credential reviews even when documents are missing.',
      icon: Award,
    },
    {
      num: '03.',
      title: 'Connect With Mentors',
      description:
        'Partner with experienced industry mentors and local NGOs for career guidance, interview practice, and networking.',
      icon: Users,
    },
    {
      num: '04.',
      title: 'Access Professional Training',
      description:
        'Enroll in digital skills, professional English, leadership, and industry-aligned courses published by verified partners.',
      icon: BookOpen,
    },
    {
      num: '05.',
      title: 'Discover Opportunities',
      description:
        'Navigate country-specific work authorization, employment rights, and banking access guides with official source links.',
      icon: Compass,
    },
  ];

  const sdgGoals = [
    { code: 'SDG 4', label: 'Quality Education', detail: 'Accessible upskilling & training pathways' },
    { code: 'SDG 8', label: 'Decent Work & Economic Growth', detail: 'Fair verified employment matching' },
    { code: 'SDG 10', label: 'Reduced Inequalities', detail: 'Overcoming credential & network barriers' },
    { code: 'SDG 16', label: 'Strong Institutions', detail: 'Transparent credential & legal guidance' },
    { code: 'SDG 17', label: 'Partnerships for the Goals', detail: 'Employers, NGOs & mentors aligned' },
  ];

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#17233B] dark:bg-[#040E27] dark:text-[#F5F7FA] flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#071B49]/95 backdrop-blur-md border-b border-slate-200 dark:border-[#123C94]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-[#071B49] dark:text-white whitespace-nowrap shrink-0"
          >
            Refugee Talent Connect
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="#how-it-works"
              className="hover:text-[#168BFF] transition-colors whitespace-nowrap shrink-0"
            >
              Pathways
            </a>
            <a
              href="#barriers"
              className="hover:text-[#168BFF] transition-colors whitespace-nowrap shrink-0"
            >
              Solutions
            </a>
            <a
              href="#sdg-impact"
              className="hover:text-[#168BFF] transition-colors whitespace-nowrap shrink-0"
            >
              Impact
            </a>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="hover:text-[#168BFF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Login
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="px-4 py-2 rounded-xl bg-[#168BFF] text-white text-sm font-semibold hover:bg-[#123C94] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-sm font-semibold text-[#123C94] dark:text-[#8DEBFF] mb-3">
                International Employment &amp; Professional Inclusion Platform
              </p>
              <h1
                className="font-display text-4xl sm:text-5xl lg:text-[3.25rem] font-extrabold tracking-tight text-[#071B49] dark:text-white leading-[1.12] mb-4"
                style={{ textWrap: 'balance' }}
              >
                Refugee Talent Connect
              </h1>
              <p className="font-display text-xl sm:text-2xl font-semibold text-[#168BFF] dark:text-[#8DEBFF] mb-5">
                Your Skills. Your Future. Your Opportunity.
              </p>
              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl mb-8">
                Refugee Talent Connect bridges skilled refugees and displaced professionals with
                verified employers, local mentors, NGOs, and accredited training providers—turning
                international qualifications and experience into meaningful careers.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#071B49] dark:bg-[#168BFF] text-white text-sm font-semibold hover:bg-[#123C94] transition-colors cursor-pointer min-h-[44px]"
                >
                  Get Started
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="inline-flex items-center px-5 py-3 rounded-xl bg-white dark:bg-[#071B49] border border-slate-300 dark:border-[#123C94] text-[#17233B] dark:text-white text-sm font-semibold hover:bg-slate-50 dark:hover:bg-[#123C94]/50 transition-colors cursor-pointer min-h-[44px]"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="inline-flex items-center px-5 py-3 rounded-xl border border-[#168BFF] text-[#123C94] dark:text-[#8DEBFF] text-sm font-semibold hover:bg-[#168BFF]/10 transition-colors cursor-pointer min-h-[44px]"
                >
                  Register
                </button>
                <PWAInstallButton />
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label="Toggle light or dark theme"
                  className="inline-flex items-center justify-center w-11 h-11 rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#071B49] text-[#17233B] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#123C94]/40 transition-colors cursor-pointer"
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-[#123C94] dark:text-[#8DEBFF] mb-4">
                  <ShieldCheck className="w-5 h-5 text-[#168BFF]" />
                  <span>Privacy-First Architecture</span>
                </div>
                <h2 className="font-display text-xl font-bold text-[#071B49] dark:text-white mb-4">
                  Built for Every Stakeholder
                </h2>
                <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
                  <div className="py-3.5">
                    <p className="text-sm font-semibold text-[#17233B] dark:text-white">
                      Refugees &amp; Skilled Professionals
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                      Build profiles even with missing documents, run Gemini AI CV analysis, match
                      with verified roles, and track applications.
                    </p>
                  </div>
                  <div className="py-3.5">
                    <p className="text-sm font-semibold text-[#17233B] dark:text-white">
                      Community Members, NGOs &amp; Mentors
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                      Provide 1-on-1 mentorship, host career workshops, and publish verified
                      training programs.
                    </p>
                  </div>
                  <div className="py-3.5">
                    <p className="text-sm font-semibold text-[#17233B] dark:text-white">
                      Verified Employers &amp; Recruiters
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                      Publish vetted vacancies, discover consenting talent, schedule interviews, and
                      review CVs securely.
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-6 pt-4 border-t border-slate-200 dark:border-[#123C94] flex items-center justify-between text-xs text-slate-500 dark:text-slate-300">
                <span>Protected Document Vault</span>
                <span aria-hidden="true">·</span>
                <span>Zero Unconsented Disclosure</span>
              </div>
            </div>
          </div>
        </section>

        {/* Onboarding Overview */}
        <section
          id="how-it-works"
          className="bg-white dark:bg-[#071B49] border-y border-slate-200 dark:border-[#123C94] py-14"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#071B49] dark:text-white mb-2">
                How Refugee Talent Connect Works
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
                A clear five-step pathway from skill recognition to sustainable employment.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-6">
              {onboardingSteps.map((step) => {
                const Icon = step.icon;
                return (
                  <div
                    key={step.num}
                    className="bg-[#F5F7FA] dark:bg-[#040E27] border border-slate-200 dark:border-[#123C94] rounded-2xl p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <span className="font-mono text-sm font-semibold text-[#168BFF] tabular-nums">
                          {step.num}
                        </span>
                        <Icon className="w-5 h-5 text-[#123C94] dark:text-[#8DEBFF]" />
                      </div>
                      <h3 className="font-display text-base font-bold text-[#071B49] dark:text-white mb-2">
                        {step.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {step.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Overcoming Barriers */}
        <section id="barriers" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
              <h3 className="font-display text-lg font-bold text-[#071B49] dark:text-white mb-2">
                Credential Recognition Center
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Submit degrees and certificates for review, track verification status transparently,
                and distinguish AI-extracted, user-submitted, and officially verified records.
              </p>
            </div>
            <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
              <h3 className="font-display text-lg font-bold text-[#071B49] dark:text-white mb-2">
                Legal &amp; Financial Access Center
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Explore country-specific guides covering work authorization, employment rights,
                banking access, and remote contracting—linked to official public sources.
              </p>
            </div>
            <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
              <h3 className="font-display text-lg font-bold text-[#071B49] dark:text-white mb-2">
                Ethical AI Job Matching
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Powered by Gemini AI to surface transferable skills, realistic career paths, and
                transparent match scores based solely on merit and job fit.
              </p>
            </div>
          </div>
        </section>

        {/* SDG Alignment */}
        <section
          id="sdg-impact"
          className="bg-[#071B49] text-white py-14 border-t border-[#123C94]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <div className="flex items-center gap-2 text-[#E8C66A] text-sm font-semibold mb-2">
                  <Globe className="w-4 h-4" />
                  <span>United Nations Sustainable Development Goals</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold">
                  Measurable Global Inclusion Impact
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="px-5 py-2.5 rounded-xl bg-[#E8C66A] text-[#071B49] text-sm font-bold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
              >
                Create Your Account
              </button>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {sdgGoals.map((goal) => (
                <div
                  key={goal.code}
                  className="bg-[#123C94]/40 border border-[#123C94] rounded-xl p-4"
                >
                  <p className="font-mono text-xs font-semibold text-[#8DEBFF] mb-1">{goal.code}</p>
                  <p className="font-display text-sm font-bold text-white mb-1">{goal.label}</p>
                  <p className="text-xs text-slate-300">{goal.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-white dark:bg-[#040E27] border-t border-slate-200 dark:border-[#123C94] py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>Refugee Talent Connect — Your Skills. Your Future. Your Opportunity.</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="hover:text-[#168BFF] cursor-pointer"
            >
              Sign In
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="hover:text-[#168BFF] cursor-pointer"
            >
              Register
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
