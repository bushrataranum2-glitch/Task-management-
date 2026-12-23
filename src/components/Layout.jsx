import React, { useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CheckSquare,
  Calendar,
  BarChart3,
  Trophy,
  Medal,
  User,
  Settings,
  LogOut,
  Menu,
  X,
  Flame,
  Coins,
  Check,
  Sun,
  Moon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import AvatarBadge from './AvatarBadge';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
      { to: '/tasks', label: 'My tasks', icon: CheckSquare },
      { to: '/calendar', label: 'Calendar', icon: Calendar },
    ],
  },
  {
    label: 'Progress',
    items: [
      { to: '/analytics', label: 'Analytics', icon: BarChart3 },
      { to: '/challenges', label: 'Challenges', icon: Trophy },
      { to: '/leaderboard', label: 'Leaderboard', icon: Medal },
    ],
  },
  {
    label: 'Account',
    items: [
      { to: '/profile', label: 'Profile', icon: User },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export default function Layout({ title, subtitle, actions, children }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    setMobileOpen(false);
    navigate('/', { replace: true });
    setTimeout(() => logout(), 0);
  };

  const levelInfo = user?.levelInfo || {
    level: user?.level || 1,
    title: 'Beginner',
    progressPercent: 0,
    xpToNext: 100,
  };

  const isDarkRendered =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const SidebarContent = ({ onNavigate }) => (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-2 mb-6">
        <Link
          to="/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-2.5 text-slate-900 dark:text-white font-semibold text-lg tracking-tight"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg btn-accent text-white">
            <Check className="w-4 h-4" strokeWidth={2.5} />
          </span>
          TaskFlow
        </Link>
      </div>

      {user && (
        <Link
          to="/profile"
          onClick={onNavigate}
          className="mb-6 rounded-lg px-2 py-2"
        >
          <div className="flex items-center gap-3">
            <AvatarBadge avatar={user.avatar} username={user.username} size="md" />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold truncate">{user.username}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Level {levelInfo.level} · {user.equippedTitle || levelInfo.title}
              </p>
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <Flame className="w-3.5 h-3.5 text-orange-500" />
              {user.currentStreak}
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2 pl-1">
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <div
                className="h-full rounded-full bg-taskflow-primary"
                style={{ width: `${levelInfo.progressPercent}%` }}
              />
            </div>
            <span className="text-[10px] tabular-nums text-slate-400">{user.xp} XP</span>
          </div>
        </Link>
      )}

      <nav className="sidebar-nav flex-1 space-y-6 overflow-y-auto pr-1">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500">
              {group.label}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                        isActive
                          ? 'bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/70 text-slate-900 dark:text-white shadow-sm'
                          : 'border border-transparent text-slate-600 dark:text-slate-400 hover:bg-white/70 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-100'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="pt-3 mt-4 border-t border-slate-200 dark:border-slate-800 space-y-1">
        <button
          type="button"
          onClick={toggleTheme}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium text-slate-600 dark:text-slate-400 hover:bg-white/70 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          {isDarkRendered ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4" />}
          <span>{isDarkRendered ? 'Light Mode' : 'Dark Mode'}</span>
        </button>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium text-slate-600 dark:text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-700 dark:hover:text-rose-300 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-taskflow-bg dark:bg-slate-950">
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 bg-taskflow-sidebar dark:bg-taskflow-sidebarDark px-4 py-5 border-r border-slate-200 dark:border-slate-800 z-30">
        <SidebarContent />
      </aside>

      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between bg-taskflow-sidebar dark:bg-taskflow-sidebarDark px-4 py-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-2 -ml-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="flex items-center gap-2 font-semibold text-base text-slate-900 dark:text-white">
            <span className="flex h-7 w-7 items-center justify-center rounded-md btn-accent text-white">
              <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
            </span>
            TaskFlow
          </span>
        </div>
        {user && (
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 px-1.5 py-1">
              <Flame className="w-3.5 h-3.5" />
              {user.currentStreak}d
            </span>
            <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 px-1.5 py-1">
              <Coins className="w-3.5 h-3.5" />
              {user.coins}
            </span>
          </div>
        )}
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-slate-950/45"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] bg-taskflow-sidebar dark:bg-taskflow-sidebarDark p-4 h-full z-50 shadow-2xl border-r border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-screen-xl w-full mx-auto">
          {(title || actions) && (
            <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                {title && (
                  <h1 className="text-2xl sm:text-[26px] font-semibold tracking-tight text-slate-900 dark:text-white">
                    {title}
                  </h1>
                )}
                {subtitle && (
                  <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1.5">{subtitle}</p>
                )}
              </div>
              {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
            </div>
          )}
          {children}
        </main>
        <footer className="px-6 py-4 text-center text-[11px] text-slate-400 dark:text-slate-500">
          © 2026 TaskFlow • Designed by Bushra Taranum
        </footer>
      </div>
    </div>
  );
}
