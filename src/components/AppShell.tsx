import React, { useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  Briefcase,
  Compass,
  FileSearch,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Scale,
  Search,
  Settings,
  Shield,
  Sun,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import type { UserRole } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

export type NavTabId =
  | 'home'
  | 'jobs'
  | 'learning'
  | 'messages'
  | 'profile'
  | 'mentors'
  | 'opportunities'
  | 'candidates'
  | 'users'
  | 'reviews'
  | 'settings'
  | 'ai-cv'
  | 'credentials'
  | 'legal'
  | 'notifications'
  | 'search';

interface NavItem {
  id: NavTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

interface AppShellProps {
  activeTab: NavTabId;
  onSelectTab: (tab: NavTabId) => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ activeTab, onSelectTab, children }) => {
  const { account, isAdmin, notifications, unreadMessagesCount, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const role: UserRole = isAdmin ? 'admin' : account?.role || 'refugee';
  const unreadNotifications = notifications.filter((n) => !n.isRead).length;

  const primaryNavByRole: Record<UserRole, NavItem[]> = {
    refugee: [
      { id: 'home', label: 'Home', icon: Home },
      { id: 'jobs', label: 'Jobs', icon: Briefcase },
      { id: 'learning', label: 'Learning', icon: BookOpen },
      { id: 'messages', label: 'Messages', icon: MessageSquare, badge: unreadMessagesCount },
      { id: 'profile', label: 'Profile', icon: User },
    ],
    community: [
      { id: 'home', label: 'Home', icon: Home },
      { id: 'mentors', label: 'Mentors', icon: Users },
      { id: 'opportunities', label: 'Opportunities', icon: Compass },
      { id: 'messages', label: 'Messages', icon: MessageSquare, badge: unreadMessagesCount },
      { id: 'profile', label: 'Profile', icon: User },
    ],
    employer: [
      { id: 'home', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'jobs', label: 'Jobs', icon: Briefcase },
      { id: 'candidates', label: 'Candidates', icon: Users },
      { id: 'messages', label: 'Messages', icon: MessageSquare, badge: unreadMessagesCount },
      { id: 'profile', label: 'Profile', icon: User },
    ],
    admin: [
      { id: 'home', label: 'Overview', icon: Shield },
      { id: 'users', label: 'Users', icon: Users },
      { id: 'jobs', label: 'Jobs', icon: Briefcase },
      { id: 'reviews', label: 'Reviews', icon: Award },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  };

  const secondaryTools: NavItem[] = [
    ...(role === 'refugee' || role === 'admin'
      ? [
          { id: 'ai-cv' as NavTabId, label: 'AI CV Analyzer', icon: FileSearch },
          { id: 'credentials' as NavTabId, label: 'Credentials', icon: Award },
          { id: 'mentors' as NavTabId, label: 'Mentorship', icon: Users },
        ]
      : []),
    { id: 'legal', label: 'Legal & Banking', icon: Scale },
    { id: 'search', label: 'Global Search', icon: Search },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: Bell,
      badge: unreadNotifications,
    },
    ...(role !== 'admin' ? [{ id: 'settings' as NavTabId, label: 'Privacy & Settings', icon: Settings }] : []),
    ...(role === 'admin'
      ? [
          { id: 'learning' as NavTabId, label: 'Learning Center', icon: BookOpen },
          { id: 'messages' as NavTabId, label: 'Messages', icon: MessageSquare, badge: unreadMessagesCount },
        ]
      : []),
  ];

  const primaryTabs = primaryNavByRole[role];

  const handleNav = (id: NavTabId) => {
    onSelectTab(id);
    setMobileDrawerOpen(false);
  };

  const activeLabel =
    [...primaryTabs, ...secondaryTools].find((item) => item.id === activeTab)?.label || 'Overview';

  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#040E27] text-[#17233B] dark:text-[#F5F7FA] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 md:flex-col md:fixed md:inset-y-0 bg-[#071B49] text-white border-r border-[#123C94] z-30">
        <div className="h-16 px-6 flex items-center border-b border-[#123C94]">
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Refugee Talent Connect
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
          <div>
            <p className="px-3 text-xs font-semibold text-[#8DEBFF] mb-2">Workspace</p>
            <nav className="space-y-1">
              {primaryTabs.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#168BFF] text-white'
                        : 'text-slate-200 hover:bg-[#123C94]/60'
                    }`}
                  >
                    <span className="flex items-center gap-3 whitespace-nowrap">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span className="font-mono text-xs tabular-nums bg-[#E8C66A] text-[#071B49] font-bold px-2 py-0.5 rounded-md">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div>
            <p className="px-3 text-xs font-semibold text-[#8DEBFF] mb-2">Resources &amp; Tools</p>
            <nav className="space-y-1">
              {secondaryTools.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#168BFF] text-white'
                        : 'text-slate-200 hover:bg-[#123C94]/60'
                    }`}
                  >
                    <span className="flex items-center gap-3 whitespace-nowrap">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span className="font-mono text-xs tabular-nums bg-[#E8C66A] text-[#071B49] font-bold px-2 py-0.5 rounded-md">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="p-4 border-t border-[#123C94] space-y-3">
          <div className="text-xs">
            <p className="font-semibold text-white truncate">{account?.fullName}</p>
            <p className="text-slate-300 capitalize">{role} account</p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-[#123C94] text-xs font-semibold text-slate-200 hover:bg-[#123C94] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 lg:pl-72 flex flex-col min-h-screen">
        {/* Top Header */}
        <header className="sticky top-0 z-20 h-14 md:h-16 bg-white/95 dark:bg-[#071B49]/95 backdrop-blur-md border-b border-slate-200 dark:border-[#123C94] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open menu"
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl text-[#071B49] dark:text-white hover:bg-slate-100 dark:hover:bg-[#123C94]/50 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#071B49] dark:text-white truncate">
                {activeLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => handleNav('search')}
              aria-label="Global search"
              className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 dark:border-[#123C94] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#123C94]/50 cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleNav('notifications')}
              aria-label="Notifications"
              className="relative inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 dark:border-[#123C94] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#123C94]/50 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#168BFF] text-white text-[10px] font-mono font-bold flex items-center justify-center tabular-nums">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 dark:border-[#123C94] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#123C94]/50 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Mobile Drawer for Secondary Modules */}
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <div
              className="fixed inset-0 bg-black/50"
              onClick={() => setMobileDrawerOpen(false)}
            />
            <div className="relative w-72 max-w-[85vw] bg-[#071B49] text-white h-full flex flex-col p-4 z-10 overflow-y-auto">
              <div className="flex items-center justify-between pb-4 border-b border-[#123C94] mb-4">
                <span className="font-display font-bold text-sm">Refugee Talent Connect</span>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close menu"
                  className="p-2 rounded-lg hover:bg-[#123C94]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-1 flex-1">
                {secondaryTools.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNav(item.id)}
                      className={`w-full flex items-center justify-between px-3 py-3 rounded-xl text-sm font-medium ${
                        activeTab === item.id
                          ? 'bg-[#168BFF] text-white'
                          : 'text-slate-200 hover:bg-[#123C94]/60'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </span>
                      {typeof item.badge === 'number' && item.badge > 0 && (
                        <span className="font-mono text-xs bg-[#E8C66A] text-[#071B49] font-bold px-2 py-0.5 rounded-md tabular-nums">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="pt-4 border-t border-[#123C94]">
                <p className="text-xs font-semibold mb-1">{account?.fullName}</p>
                <p className="text-xs text-slate-300 capitalize mb-3">{role} account</p>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#123C94] text-xs font-semibold"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Viewport Body */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-10">
          {children}
        </main>

        {/* Mobile Bottom Tab Bar (5 tabs, <= 15% sticky height) */}
        <nav
          aria-label="Primary mobile navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#071B49]/95 backdrop-blur-md border-t border-slate-200 dark:border-[#123C94] pb-safe"
        >
          <div className="grid grid-cols-5 h-16 items-center">
            {primaryTabs.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`relative flex flex-col items-center justify-center h-full min-h-[44px] ${
                    active
                      ? 'text-[#168BFF] dark:text-[#8DEBFF]'
                      : 'text-slate-500 dark:text-slate-300'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] font-medium mt-1 truncate max-w-[64px]">
                    {item.label}
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="absolute top-1.5 right-3 w-4 h-4 rounded-full bg-[#E8C66A] text-[#071B49] text-[9px] font-mono font-bold flex items-center justify-center tabular-nums">
                      {item.badge > 9 ? '9+' : item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
};
