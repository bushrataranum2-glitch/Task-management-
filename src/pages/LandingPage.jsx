import React from 'react';
import { Link } from 'react-router-dom';
import {
  CheckSquare,
  Calendar,
  BarChart3,
  Trophy,
  ArrowRight,
  Check,
  Sun,
  Moon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function LandingPage() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const features = [
    {
      title: 'Smart Task Management',
      desc: 'Create, edit, and organize tasks with priorities, categories, checklists, recurring schedules, and deadline views.',
      icon: CheckSquare,
      color: 'text-taskflow-primary dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40',
    },
    {
      title: 'Interactive Calendar',
      desc: 'Switch seamlessly between monthly and weekly views, spot overdue deadlines, and create tasks straight from any date.',
      icon: Calendar,
      color: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40',
    },
    {
      title: 'Real-Time Analytics',
      desc: 'See completed work, task mix, and weekly patterns without digging through your history.',
      icon: BarChart3,
      color: 'text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800',
    },
    {
      title: 'Gamified Productivity',
      desc: 'Earn XP and virtual coins, build daily streaks, unlock achievements, and compete on the global leaderboard.',
      icon: Trophy,
      color: 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-taskflow-bg dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Navbar */}
      <header className="bg-taskflow-sidebar dark:bg-taskflow-sidebarDark border-b border-slate-200 dark:border-slate-800">
        <nav className="max-w-7xl mx-auto px-5 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg btn-accent text-white">
              <Check className="w-4 h-4" strokeWidth={2.5} />
            </span>
            TaskFlow
          </Link>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 dark:text-slate-300 transition"
              aria-label="Toggle theme"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-lg btn-accent px-4 py-2 text-sm font-medium text-white transition"
              >
                Open Dashboard <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg btn-accent px-4 py-2 text-sm font-medium text-white transition"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </nav>
      </header>

      {/* Hero */}
      <section className="flex-1 max-w-7xl w-full mx-auto px-5 sm:px-8 py-14 sm:py-20 lg:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <div className="max-w-xl">
            <p className="mb-5 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-taskflow-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-taskflow-primary" />
              A clearer way to move work forward
            </p>
            <h1 className="text-[2.6rem] sm:text-5xl lg:text-[3.5rem] font-semibold tracking-[-0.045em] text-slate-900 dark:text-white leading-[1.08]">
              Make room for the work that matters.
            </h1>
            <p className="mt-5 max-w-lg text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-7">
              Bring your tasks, plans, and progress into one calm workspace. Stay on top of the day without adding noise to it.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <Link
                to={user ? '/dashboard' : '/register'}
                className="inline-flex items-center justify-center gap-2 rounded-lg btn-accent px-5 py-3 text-sm font-semibold text-white transition"
              >
                {user ? 'Open your workspace' : 'Get started for free'}
                <ArrowRight className="w-4 h-4" />
              </Link>
              {!user && (
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-5 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                >
                  Sign in
                </Link>
              )}
            </div>
            <div className="mt-8 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Check className="w-4 h-4 text-emerald-600" />
              Tasks, focus, and momentum — all in one place
            </div>
          </div>

          <div className="relative max-w-[540px] w-full mx-auto lg:ml-auto">
            <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-taskflow-surfaceDark shadow-md">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 px-5 py-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">Today, in focus</p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Monday · 3 priorities</p>
                </div>
                <span className="rounded-md bg-rose-50 dark:bg-rose-950/40 px-2 py-1 text-[11px] font-medium text-rose-700 dark:text-rose-300">
                  2 of 5 done
                </span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 px-5">
                {[
                  { title: 'Review the project brief', detail: 'Work · High priority', done: true },
                  { title: 'Prepare notes for the team', detail: 'Work · Due at 2:30 PM', done: false },
                  { title: 'Plan the week ahead', detail: 'Personal · 15 minutes', done: false },
                ].map((task) => (
                  <div key={task.title} className="flex items-center gap-3 py-4">
                    <span className={`flex h-[18px] w-[18px] items-center justify-center rounded-full border ${
                      task.done
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}>
                      {task.done && <Check className="h-3 w-3" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-sm font-medium ${task.done ? 'text-slate-400 line-through' : 'text-slate-800 dark:text-slate-100'}`}>
                        {task.title}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{task.detail}</p>
                    </div>
                    {!task.done && <span className="h-1.5 w-1.5 rounded-full bg-taskflow-primary" />}
                  </div>
                ))}
              </div>
              <div className="border-t border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 px-5 py-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600 dark:text-slate-300">Weekly progress</span>
                  <span className="text-slate-500 dark:text-slate-400">68%</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                  <div className="h-full w-[68%] rounded-full bg-taskflow-primary" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-7xl w-full mx-auto px-5 sm:px-8 pb-16">
        <div className="mb-7 flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-t border-slate-200 dark:border-slate-800 pt-7">
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Everything you need to stay in flow.
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">Simple tools, one thoughtful workspace.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-7">
          {features.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="border-t border-slate-200 dark:border-slate-800 pt-5"
              >
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center mb-4 ${feat.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">
                  {feat.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {feat.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-taskflow-sidebar dark:bg-taskflow-sidebarDark text-slate-500 dark:text-slate-400 text-center py-5 text-xs border-t border-slate-200 dark:border-slate-800">
        © 2026 TaskFlow • Designed by Bushra Taranum
      </footer>
    </div>
  );
}
