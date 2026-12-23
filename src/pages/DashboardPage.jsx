import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Flame,
  Sparkles,
  Plus,
  CalendarClock,
  Check,
  ArrowUpRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api from '../api/axios';
import Layout from '../components/Layout';
import MigrationBanner from '../components/MigrationBanner';
import TaskModal from '../components/TaskModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatReadableDate, isOverdue } from '../utils/dateUtils';

export default function DashboardPage() {
  const { updateUserState } = useAuth();
  const { showSuccess, showError, celebrateGamification } = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await api.get('/gamification/dashboard');
      setData(res.data);
      if (res.data.user) updateUserState(res.data.user);
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [showError, updateUserState]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleToggleTask = async (taskId) => {
    try {
      const res = await api.patch(`/tasks/${taskId}/toggle`);
      if (res.data.user) updateUserState(res.data.user);
      if (res.data.gamification) celebrateGamification(res.data.gamification);
      await loadDashboard();
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to update task.');
    }
  };

  const handleCreateTask = async (payload) => {
    const res = await api.post('/tasks', payload);
    if (res.data.user) updateUserState(res.data.user);
    if (res.data.gamification) celebrateGamification(res.data.gamification);
    else showSuccess('Task created!');
    await loadDashboard();
  };

  if (loading) {
    return (
      <Layout title="Dashboard" subtitle="A clear picture of today's work and the week ahead.">
        <div className="border-y border-slate-200 py-5 dark:border-slate-800">
          <div className="h-1.5 w-40 animate-pulse rounded-full bg-slate-200 dark:bg-slate-700" />
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Loading your workspace…</p>
        </div>
      </Layout>
    );
  }

  const stats = data?.stats || {};
  const levelInfo = stats.levelInfo || {
    level: 1,
    title: 'Beginner',
    totalXP: 0,
    nextLevelXP: 100,
    xpToNext: 100,
    progressPercent: 0,
  };

  const statCards = [
    {
      label: 'Total tasks',
      value: stats.totalTasks ?? 0,
      sub: `${stats.pendingTasks ?? 0} still open`,
    },
    {
      label: 'Completed',
      value: stats.completedTasks ?? 0,
      sub: `${stats.completionRate ?? 0}% completion rate`,
    },
    {
      label: 'In progress',
      value: stats.inProgressTasks ?? 0,
      sub: `${stats.todaysTasksCount ?? 0} due today`,
    },
    {
      label: 'Overdue',
      value: stats.overdueTasks ?? 0,
      sub: stats.overdueTasks > 0 ? 'Needs a look' : 'All clear',
    },
  ];

  return (
    <Layout
      title="Dashboard"
      subtitle="A clear picture of today's work and the week ahead."
      actions={
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg btn-accent px-3.5 py-2 text-sm font-medium text-white transition"
        >
          <Plus className="w-4 h-4" />
          New Task
        </button>
      }
    >
      <MigrationBanner onMigrated={loadDashboard} />

      <section className="mb-7 border-y border-slate-200 dark:border-slate-800 py-4">
        <div className="grid items-center gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(260px,0.7fr)]">
          <div className="flex items-center gap-4">
            <span className="hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  Level {levelInfo.level} <span className="font-normal text-slate-500 dark:text-slate-400">· {levelInfo.title}</span>
                </p>
                <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-800 dark:text-slate-100">{stats.xp ?? 0}</span> XP
                  <span className="mx-1.5 text-slate-300">/</span>
                  {levelInfo.xpToNext} to next
                </p>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <div
                  className="h-full rounded-full bg-taskflow-primary"
                  style={{ width: `${levelInfo.progressPercent}%` }}
                />
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400 lg:justify-end">
            <span className="inline-flex items-center gap-1.5">
              <Flame className="h-3.5 w-3.5 text-orange-500" />
              {stats.currentStreak ?? 0} day streak
            </span>
            <span>
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                {stats.unlockedAchievementsCount ?? 0}/{stats.totalAchievementsCount ?? 0}
              </span>{' '}
              achievements
            </span>
            <Link to="/profile" className="inline-flex items-center gap-1 font-medium text-taskflow-primary hover:underline">
              View profile <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      <div className="mb-8 grid grid-cols-2 divide-x divide-slate-200 border-b border-slate-200 dark:divide-slate-800 dark:border-slate-800 sm:grid-cols-4">
        {statCards.map((card) => (
          <div key={card.label} className="py-3 first:pl-0 sm:px-4 lg:px-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{card.label}</p>
            <p className="mt-1 text-[24px] font-semibold leading-none tabular-nums text-slate-900 dark:text-white">
              {card.value}
            </p>
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">{card.sub}</p>
          </div>
        ))}
      </div>

      <section className="mb-8 border-t border-slate-200 pt-4 dark:border-slate-800">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Weekly activity</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Tasks created and completed · last 7 days</p>
          </div>
          <Link to="/analytics" className="inline-flex items-center gap-1 text-xs font-medium text-taskflow-primary hover:underline">
            Analytics <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="h-56 sm:h-60">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.weeklyProductivity || []} barGap={5}>
              <CartesianGrid vertical={false} stroke="var(--tf-border)" />
              <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#85827b' }} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#85827b' }} width={28} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--tf-surface)',
                  border: '1px solid var(--tf-border)',
                  borderRadius: 6,
                  color: 'var(--tf-text)',
                  fontSize: 12,
                }}
                cursor={{ fill: 'rgba(125, 120, 110, 0.06)' }}
              />
              <Bar dataKey="completed" name="Completed" fill="#16836d" radius={[2, 2, 0, 0]} maxBarSize={24} />
              <Bar dataKey="created" name="Created" fill="#c65340" radius={[2, 2, 0, 0]} maxBarSize={24} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Today's Tasks & Daily Goals */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        <section className="border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Today&apos;s Tasks ({data?.todaysTasks?.length || 0})
            </h2>
            <Link to="/tasks" className="inline-flex items-center gap-1 text-xs font-medium text-taskflow-primary hover:underline">
              All tasks <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {!data?.todaysTasks?.length ? (
            <p className="py-4 text-sm text-slate-500 dark:text-slate-400">
              No tasks due today. Enjoy the open space.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {data.todaysTasks.map((task) => (
                <div
                  key={task._id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => handleToggleTask(task._id)}
                      className={`w-[18px] h-[18px] rounded-full flex items-center justify-center border transition shrink-0 ${
                        task.status === 'Completed'
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : 'border-slate-300 dark:border-slate-600 hover:border-emerald-600'
                      }`}
                      aria-label={task.status === 'Completed' ? 'Mark task incomplete' : 'Mark task complete'}
                    >
                      {task.status === 'Completed' && <Check className="w-3 h-3" />}
                    </button>
                    <div className="min-w-0">
                      <p
                        className={`text-[13px] font-medium truncate ${
                          task.status === 'Completed' ? 'line-through text-slate-400' : ''
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {task.category} • {task.priority}
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                    {task.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Daily Goals */}
        <section className="border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Daily goals
            </h2>
            <Link to="/challenges" className="inline-flex items-center gap-1 text-xs font-medium text-taskflow-primary hover:underline">
              Challenges <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="space-y-4">
            {(data?.dailyGoals || []).map((goal) => {
              const pct = Math.min(100, Math.round((goal.progress / goal.target) * 100));
              return (
                <div key={goal.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[13px] font-medium text-slate-800 dark:text-slate-100">
                      {goal.title}
                    </span>
                    <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                      {goal.progress}/{goal.target} • +{goal.rewardXP} XP
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        goal.completed ? 'bg-emerald-500' : 'btn-accent'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Upcoming Deadlines & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-8">
        <section className="border-t border-slate-200 pt-4 dark:border-slate-800">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <CalendarClock className="h-4 w-4 text-slate-400" />
            Coming up
          </h2>
          {!data?.upcomingDeadlines?.length ? (
            <p className="py-3 text-sm text-slate-500 dark:text-slate-400">
              No deadlines in the next seven days.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {data.upcomingDeadlines.map((t) => (
                <div
                  key={t._id}
                  className="flex items-center justify-between gap-3 py-3 text-sm"
                >
                  <div>
                    <p className="text-[13px] font-medium">{t.title}</p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {t.category} • {t.priority}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-xs tabular-nums ${
                      isOverdue(t)
                        ? 'text-rose-700 dark:text-rose-300'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {formatReadableDate(t.dueDate)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="border-t border-slate-200 pt-4 dark:border-slate-800">
          <h2 className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">
            Recent activity
          </h2>
          {!data?.recentActivity?.length ? (
            <p className="py-3 text-sm text-slate-500 dark:text-slate-400">
              Complete a task to start a record of your progress.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {data.recentActivity.slice(0, 6).map((act) => (
                <div
                  key={act._id}
                  className="flex items-center justify-between gap-3 py-3 text-sm"
                >
                  <p className="truncate pr-3 text-[13px] text-slate-700 dark:text-slate-200">
                    {act.description}
                  </p>
                  <div className="flex shrink-0 items-center gap-2 text-[11px] font-medium tabular-nums">
                    {act.amount > 0 && (
                      <span className="text-taskflow-primary">+{act.amount} XP</span>
                    )}
                    {act.coinsDelta !== 0 && (
                      <span className={act.coinsDelta > 0 ? 'text-amber-500' : 'text-rose-500'}>
                        {act.coinsDelta > 0 ? `+${act.coinsDelta}` : act.coinsDelta}c
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <TaskModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleCreateTask}
      />
    </Layout>
  );
}
