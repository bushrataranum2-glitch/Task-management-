import React, { useEffect, useState } from 'react';
import { Crown, Flame, Medal, Sparkles, CheckCircle2 } from 'lucide-react';
import api from '../api/axios';
import Layout from '../components/Layout';
import AvatarBadge from '../components/AvatarBadge';
import { useToast } from '../context/ToastContext';

export default function LeaderboardPage() {
  const { showError } = useToast();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get('/gamification/leaderboard');
        setEntries(data.leaderboard || []);
      } catch (err) {
        showError(err.response?.data?.message || 'Failed to load leaderboard.');
      } finally {
        setLoading(false);
      }
    })();
  }, [showError]);

  return (
    <Layout
      title="Leaderboard"
      subtitle="A snapshot of earned XP and completed work across the community."
    >
      <div className="border-y border-slate-200 dark:border-slate-800">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading rankings...</div>
        ) : entries.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No players ranked yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-3 font-medium">Rank</th>
                  <th className="py-2.5 px-3 font-medium">Player</th>
                  <th className="py-2.5 px-3 font-medium">Level</th>
                  <th className="py-2.5 px-3 font-medium">Total XP</th>
                  <th className="py-2.5 px-3 font-medium">Tasks done</th>
                  <th className="py-2.5 px-3 font-medium">Streak</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {entries.map((row) => (
                  <tr
                    key={row.id}
                    className={
                      row.isCurrentUser
                        ? 'bg-rose-50/60 dark:bg-rose-950/20 font-semibold'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }
                  >
                    <td className="py-3 px-3 font-semibold tabular-nums">
                      {row.rank === 1 ? (
                        <span className="inline-flex items-center gap-1 text-amber-500">
                          <Crown className="w-4 h-4" /> #1
                        </span>
                      ) : row.rank <= 3 ? (
                        <span className="inline-flex items-center gap-1 text-taskflow-primary">
                          <Medal className="w-4 h-4" /> #{row.rank}
                        </span>
                      ) : (
                        `#${row.rank}`
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-3">
                        <AvatarBadge avatar={row.avatar} username={row.username} size="sm" />
                        <div>
                          <p className="text-slate-900 dark:text-white">
                            {row.username}
                            {row.isCurrentUser && (
                              <span className="ml-2 text-[10px] font-medium text-taskflow-primary">
                                You
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {row.equippedTitle || row.levelTitle}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        Lv.{row.level} • {row.levelTitle}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-semibold text-taskflow-primary">
                      <span className="inline-flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" /> {row.xp}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        {row.totalCompletedTasks}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span className="inline-flex items-center gap-1 text-orange-500 font-semibold">
                        <Flame className="w-3.5 h-3.5" />
                        {row.currentStreak}d
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Layout>
  );
}
