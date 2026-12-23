import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Coins, Flame, Gift, Sparkles, Trophy, Check } from 'lucide-react';
import api from '../api/axios';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function ChallengesPage() {
  const { updateUserState } = useAuth();
  const { showSuccess, showError } = useToast();

  const [challenges, setChallenges] = useState({ daily: [], weekly: [] });
  const [rewardsData, setRewardsData] = useState({ coins: 0, rewards: [] });
  const [loading, setLoading] = useState(true);
  const [busyRewardId, setBusyRewardId] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const [chRes, rwRes] = await Promise.all([
        api.get('/challenges'),
        api.get('/gamification/rewards'),
      ]);
      setChallenges({ daily: chRes.data.daily || [], weekly: chRes.data.weekly || [] });
      setRewardsData({ coins: rwRes.data.coins || 0, rewards: rwRes.data.rewards || [] });
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to load challenges & rewards.');
    } finally {
      setLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleUnlockReward = async (reward) => {
    setBusyRewardId(reward.id);
    try {
      const { data } = await api.post(`/gamification/rewards/${reward.id}/unlock`);
      if (data.user) updateUserState(data.user);
      showSuccess(data.message);
      await loadData();
    } catch (err) {
      showError(err.response?.data?.message || 'Unable to unlock reward.');
    } finally {
      setBusyRewardId(null);
    }
  };

  const handleEquipReward = async (reward) => {
    setBusyRewardId(reward.id);
    try {
      const { data } = await api.post(`/gamification/rewards/${reward.id}/equip`);
      if (data.user) updateUserState(data.user);
      showSuccess(data.message);
      await loadData();
    } catch (err) {
      showError(err.response?.data?.message || 'Unable to equip reward.');
    } finally {
      setBusyRewardId(null);
    }
  };

  const renderChallengeList = (items, typeColor) => (
    <div className="divide-y border-y border-slate-200 dark:border-slate-800">
      {items.length === 0 ? (
        <p className="py-4 text-sm text-slate-500 dark:text-slate-400">
          No challenges available right now.
        </p>
      ) : (
        items.map((ch) => (
          <article
            key={ch.key}
            className="grid gap-3 py-3.5 md:grid-cols-[minmax(0,1fr)_180px_140px] md:items-center"
          >
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <h3 className="text-[13px] font-semibold text-slate-900 dark:text-white">
                  {ch.title}
                </h3>
                <span className={`text-[10px] font-medium uppercase tracking-wide ${typeColor}`}>
                  {ch.type}
                </span>
                {ch.completed && (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {ch.description}
              </p>
            </div>
            <div>
              <div className="mb-1 flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span className="tabular-nums">{ch.progress}/{ch.target}</span>
                <span className="tabular-nums">{ch.progressPercent}%</span>
              </div>
              <div className="h-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <div
                  className={`h-full rounded-full ${ch.completed ? 'bg-emerald-600' : 'bg-taskflow-primary'}`}
                  style={{ width: `${ch.progressPercent}%` }}
                />
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                <Sparkles className="h-3 w-3 text-taskflow-primary" /> {ch.rewardXP} XP
              </span>
              <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                <Coins className="h-3 w-3 text-amber-600" /> {ch.rewardCoins}
              </span>
            </div>
          </article>
        ))
      )}
    </div>
  );

  return (
    <Layout
      title="Challenges"
      subtitle="Small goals that recognize steady progress. Rewards are optional."
      actions={
        <div className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300">
          <Coins className="w-4 h-4 text-amber-600" />
          {rewardsData.coins} coins
        </div>
      }
    >
      {loading ? (
        <div className="border-y border-slate-200 py-5 dark:border-slate-800">
          <div className="h-1.5 w-40 animate-pulse rounded-full bg-slate-200 dark:bg-slate-700" />
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Loading challenges…</p>
        </div>
      ) : (
        <div className="space-y-9">
          {/* Daily Challenges */}
          <section>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Flame className="h-4 w-4 text-orange-500" />
              Daily
            </h2>
            {renderChallengeList(
              challenges.daily,
              'text-taskflow-primary'
            )}
          </section>

          {/* Weekly Challenges */}
          <section>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Trophy className="h-4 w-4 text-slate-500" />
              Weekly
            </h2>
            {renderChallengeList(
              challenges.weekly,
              'text-slate-500 dark:text-slate-400'
            )}
          </section>

          {/* Virtual Rewards Shop */}
          <section>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Gift className="h-4 w-4 text-slate-500" />
              Rewards
            </h2>
            <div className="divide-y border-y border-slate-200 dark:border-slate-800">
              {rewardsData.rewards.length === 0 ? (
                <p className="py-4 text-sm text-slate-500 dark:text-slate-400">
                  No rewards are available right now.
                </p>
              ) : rewardsData.rewards.map((rw) => (
                <article
                  key={rw.id}
                  className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center"
                >
                  <span
                    className="h-4 w-4 shrink-0 rounded-sm ring-1 ring-black/10"
                    style={{ backgroundColor: rw.previewColor }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <h3 className="text-[13px] font-semibold text-slate-900 dark:text-white">
                        {rw.name}
                      </h3>
                      <span className="text-[10px] uppercase tracking-wide text-slate-400">
                        {rw.type}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {rw.description}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {rw.cost === 0 ? 'Free' : `${rw.cost} coins`}
                    </span>

                    {rw.equipped ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                        <Check className="w-3.5 h-3.5" /> Equipped
                      </span>
                    ) : rw.unlocked ? (
                      <button
                        type="button"
                        disabled={busyRewardId === rw.id}
                        onClick={() => handleEquipReward(rw)}
                        className="rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                      >
                        Equip
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyRewardId === rw.id || rewardsData.coins < rw.cost}
                        onClick={() => handleUnlockReward(rw)}
                        className="rounded-md btn-accent px-2.5 py-1.5 text-xs font-medium text-white transition disabled:opacity-50"
                      >
                        {busyRewardId === rw.id ? 'Unlocking...' : 'Unlock'}
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}
    </Layout>
  );
}
