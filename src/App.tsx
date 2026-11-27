import React, { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { AppShell, type NavTabId } from './components/AppShell';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OnboardingSetup } from './components/OnboardingSetup';
import { WelcomeLanding } from './components/WelcomeLanding';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import type { UserRole } from './types';
import { AdminDashboard } from './views/AdminDashboard';
import { AiCvAnalyzerView } from './views/AiCvAnalyzerView';
import { CommunityDashboard } from './views/CommunityDashboard';
import { CredentialCenterView } from './views/CredentialCenterView';
import { EmployerDashboard } from './views/EmployerDashboard';
import { GlobalSearchView } from './views/GlobalSearchView';
import { JobsMarketplaceView } from './views/JobsMarketplaceView';
import { LearningCenterView } from './views/LearningCenterView';
import { LegalResourcesView } from './views/LegalResourcesView';
import { MentorshipView } from './views/MentorshipView';
import { MessagesView } from './views/MessagesView';
import { NotificationsView } from './views/NotificationsView';
import { ProfileView } from './views/ProfileView';
import { RefugeeDashboard } from './views/RefugeeDashboard';
import { SettingsView } from './views/SettingsView';

const AppRouter: React.FC = () => {
  const { firebaseUser, account, isAdmin, loading, needsOnboarding, logout } = useAuth();
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);
  const [activeTab, setActiveTab] = useState<NavTabId>('home');
  const [chatRecipient, setChatRecipient] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    if (!firebaseUser) {
      setActiveTab('home');
      setChatRecipient(null);
    }
  }, [firebaseUser]);

  const handleStartChat = (recipientId: string, recipientName: string) => {
    setChatRecipient({ id: recipientId, name: recipientName });
    setActiveTab('messages');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#040E27] flex items-center justify-center p-6">
        <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl px-6 py-5 text-sm font-semibold text-[#071B49] dark:text-white">
          Loading Refugee Talent Connect...
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <>
        <WelcomeLanding onOpenAuth={(mode) => setAuthModalMode(mode)} />
        {authModalMode && (
          <AuthModal initialMode={authModalMode} onClose={() => setAuthModalMode(null)} />
        )}
      </>
    );
  }

  if (!firebaseUser.emailVerified || needsOnboarding || !account) {
    return <OnboardingSetup />;
  }

  if (account.accountStatus === 'suspended') {
    return (
      <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#040E27] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-8 text-center space-y-4">
          <ShieldAlert className="w-10 h-10 text-red-600 mx-auto" />
          <h1 className="font-display text-xl font-bold text-[#071B49] dark:text-white">
            Account Suspended
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Your account has been suspended by a platform administrator. Contact support if you
            believe this is an error.
          </p>
          <button
            type="button"
            onClick={() => void logout()}
            className="px-5 py-2.5 rounded-xl bg-[#071B49] text-white text-xs font-semibold cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const effectiveRole: UserRole = isAdmin ? 'admin' : account.role;

  const renderTabContent = () => {
    switch (activeTab) {
      case 'home':
        if (effectiveRole === 'admin') return <AdminDashboard mode="overview" />;
        if (effectiveRole === 'employer')
          return <EmployerDashboard mode="home" onStartChat={handleStartChat} />;
        if (effectiveRole === 'community') return <CommunityDashboard mode="home" />;
        return <RefugeeDashboard onNavigate={setActiveTab} />;

      case 'jobs':
        if (effectiveRole === 'admin') return <AdminDashboard mode="jobs" />;
        if (effectiveRole === 'employer')
          return <EmployerDashboard mode="jobs" onStartChat={handleStartChat} />;
        return <JobsMarketplaceView />;

      case 'candidates':
        if (effectiveRole === 'employer') {
          return <EmployerDashboard mode="candidates" onStartChat={handleStartChat} />;
        }
        return <GlobalSearchView onNavigate={setActiveTab} onStartChat={handleStartChat} />;

      case 'opportunities':
        if (effectiveRole === 'community') return <CommunityDashboard mode="opportunities" />;
        return <LearningCenterView />;

      case 'learning':
        return <LearningCenterView />;

      case 'mentors':
        return <MentorshipView onStartChat={handleStartChat} />;

      case 'ai-cv':
        return <AiCvAnalyzerView />;

      case 'credentials':
        return <CredentialCenterView />;

      case 'legal':
        return <LegalResourcesView />;

      case 'messages':
        return <MessagesView initialRecipient={chatRecipient} />;

      case 'notifications':
        return <NotificationsView />;

      case 'search':
        return <GlobalSearchView onNavigate={setActiveTab} onStartChat={handleStartChat} />;

      case 'users':
        return <AdminDashboard mode="users" />;

      case 'reviews':
        return <AdminDashboard mode="reviews" />;

      case 'settings':
        if (effectiveRole === 'admin') return <AdminDashboard mode="settings" />;
        return <SettingsView />;

      case 'profile':
        if (effectiveRole === 'employer')
          return <EmployerDashboard mode="home" onStartChat={handleStartChat} />;
        if (effectiveRole === 'community') return <CommunityDashboard mode="home" />;
        if (effectiveRole === 'admin') return <AdminDashboard mode="overview" />;
        return <ProfileView />;

      default:
        return <RefugeeDashboard onNavigate={setActiveTab} />;
    }
  };

  return (
    <AppShell activeTab={activeTab} onSelectTab={setActiveTab}>
      {renderTabContent()}
    </AppShell>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <AppRouter />
          <OfflineIndicator />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
