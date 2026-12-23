import React, { useEffect, useState } from 'react';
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
import { useToast } from '../context/ToastContext';

const PRIORITY_COLORS = ['#9b9a91', '#718496', '#bb854f', '#bd5945'];

export default function AnalyticsPage() {
  const { showError } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/gamification/dashboard');
        setData(res.data);
      } catch (err) {
        showError(err.response?.data?.message || 'Failed to load analytics.');
      } finally {
        setLoading(false);
      }
    })();
  }, [showError]);

  const stats = data?.stats || {};
  const priorityBreakdown = data?.priorityBreakdown || [];
  const priorityTotal = priorityBreakdown.reduce((total, item) => total + item.count, 0);

  return (
    <Layout
      title="Analytics"
      subtitle="A useful view of what's moving, what's complete, and where effort goes."
    >
      {loading ? (
        <div className="border-y border-slate-200 py-5 dark:border-slate-800">
          <div className="h-1.5 w-40 animate-pulse rounded-full bg-slate-200 dark:bg-slate-700" />
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Loading your insights…</p>
        </div>
      ) : (
        <div className="space-y-8">
          <section className="grid gap-6 border-y border-slate-200 py-4 dark:border-slate-800 md:grid-cols-[minmax(0,1fr)_230px] md:items-center">
            <div className="grid grid-cols-2 gap-y-4 sm:grid-cols-4 sm:gap-0 sm:divide-x sm:divide-slate-200 dark:sm:divide-slate-800">
              {[
                { label: 'Total tasks', value: stats.totalTasks ?? 0 },
                { label: 'Completed', value: stats.completedTasks ?? 0 },
                { label: 'In progress', value: stats.inProgressTasks ?? 0 },
                { label: 'Pending', value: stats.pendingTasks ?? 0 },
              ].map((item) => (
                <div key={item.label} className="sm:px-4 first:sm:pl-0">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{item.label}</p>
                  <p className="mt-1 text-[23px] font-semibold leading-none tabular-nums text-slate-900 dark:text-white">
                    {item.value}
                  </p>
                </div>
              ))}
            </div>
            <div>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Completion rate</p>
                <p className="text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                  {stats.completionRate ?? 0}%
                </p>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <div
                  className="h-full rounded-full bg-taskflow-primary"
                  style={{ width: `${stats.completionRate ?? 0}%` }}
                />
              </div>
            </div>
          </section>

          <section className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1.35fr)_minmax(260px,0.65fr)]">
            <div className="min-w-0 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="mb-3">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Tasks by category</h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Created compared with completed</p>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.categoryBreakdown || []} barGap={5}>
                    <CartesianGrid vertical={false} stroke="var(--tf-border)" />
                    <XAxis
                      dataKey="category"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#85827b' }}
                    />
                    <YAxis
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#85827b' }}
                      width={28}
                    />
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
                    <Bar dataKey="total" name="Total" fill="#c65340" radius={[2, 2, 0, 0]} maxBarSize={28} />
                    <Bar dataKey="completed" name="Completed" fill="#16836d" radius={[2, 2, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="mb-3">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Priority mix</h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">How your tasks are weighted</p>
              </div>
              {priorityBreakdown.length === 0 ? (
                <p className="py-4 text-sm text-slate-500 dark:text-slate-400">
                  Add tasks to see your priority mix.
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {priorityBreakdown.map((item, index) => {
                    const share = priorityTotal ? Math.round((item.count / priorityTotal) * 100) : 0;
                    return (
                      <div key={item.priority} className="py-3 first:pt-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-700 dark:text-slate-200">
                            {item.priority}
                          </span>
                          <span className="tabular-nums text-slate-500 dark:text-slate-400">
                            {item.count} <span className="ml-1 text-slate-400">· {share}%</span>
                          </span>
                        </div>
                        <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${share}%`,
                              backgroundColor: PRIORITY_COLORS[index % PRIORITY_COLORS.length],
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </Layout>
  );
}
