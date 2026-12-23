import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Coins,
  Flame,
  Lock,
  Sparkles,
  Trophy,
  History,
} from 'lucide-react';
import api from '../api/axios';
import Layout from '../components/Layout';
import AvatarBadge, { AVATAR_PRESETS } from '../components/AvatarBadge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function ProfilePage() {
  const { user, updateUserState } = useAuth();
  const { showSuccess, showError } = useToast();

  const [achievements, setAchievements] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [stats, setStats] = useState({});
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [bio, setBio] = useState('');
  const [avatar, setAvatar] = useState('avatar-1');
  const [saving, setSaving] = useState(false);

  const loadProfile = useCallback(async () => {
    try {
      const [profRes, achRes] = await Promise.all([
        api.get('/users/profile'),
        api.get('/gamification/achievements'),
      ]);
      const u = profRes.data.user;
      if (u) {
        updateUserState(u);
        setUsername(u.username || '');
        setEmail(u.email || '');
        setBio(u.bio || '');
        setAvatar(u.avatar || 'avatar-1');
      }
      setStats(profRes.data.stats || {});
      setTransactions(profRes.data.recentTransactions || []);
      setAchievements(achRes.data.achievements || []);
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to load profile.');
    }
  }, [showError, updateUserState]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/users/profile', { username, email, bio, avatar });
      if (data.user) updateUserState(data.user);
      showSuccess('Profile updated!');
    } catch (err) {
      showError(err.response?.data?.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const levelInfo = user?.levelInfo || { level: 1, title: 'Beginner', progressPercent: 0, xpToNext: 100 };
  const unlockedAvatars = AVATAR_PRESETS.filter(
    (p) => p.id !== 'avatar-crown' || user?.unlockedRewards?.includes('avatar-crown')
  );

  return (
    <Layout title="Profile" subtitle="Your account, progress, and achievements in one place.">
      <div className="grid grid-cols-1 gap-8 mb-9 lg:grid-cols-[minmax(240px,0.8fr)_minmax(0,1.6fr)]">
        <div>
          <div className="flex items-center gap-4">
            <AvatarBadge avatar={avatar} username={username} size="lg" />
            <div className="min-w-0">
              <h2 className="text-base font-semibold truncate">{user?.username}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{user?.email}</p>
              <span className="mt-1 inline-block text-xs font-medium text-taskflow-primary">
                Lv.{levelInfo.level} • {user?.equippedTitle || levelInfo.title}
              </span>
            </div>
          </div>

          {user?.bio && (
            <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">{user.bio}</p>
          )}

          <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Total XP</p>
              <p className="mt-0.5 font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1">
                <Sparkles className="w-4 h-4" /> {user?.xp ?? 0}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Coins</p>
              <p className="mt-0.5 font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1">
                <Coins className="w-4 h-4" /> {user?.coins ?? 0}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Current Streak</p>
              <p className="mt-0.5 font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1">
                <Flame className="w-4 h-4" /> {user?.currentStreak ?? 0}d
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Longest Streak</p>
              <p className="mt-0.5 font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1">
                <Trophy className="w-4 h-4" /> {user?.longestStreak ?? 0}d
              </p>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Tasks Completed: {user?.totalCompletedTasks ?? 0}</span>
            <span>Rate: {stats.completionRate ?? 0}%</span>
          </div>
        </div>

        {/* Edit Profile Form */}
        <form
          onSubmit={handleSave}
          className="space-y-4 lg:border-l lg:border-slate-200 lg:pl-7 dark:lg:border-slate-800"
        >
          <h2 className="text-sm font-semibold">Edit profile</h2>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-2">Choose avatar</label>
            <div className="flex flex-wrap gap-2">
              {unlockedAvatars.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setAvatar(preset.id)}
                  className={`p-1 rounded-lg transition ${
                    avatar === preset.id ? 'ring-2 ring-taskflow-primary' : 'opacity-75 hover:opacity-100'
                  }`}
                  title={preset.label}
                >
                  <AvatarBadge avatar={preset.id} size="md" />
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">Username</label>
              <input
                type="text"
                required
                minLength={3}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Bio</label>
            <textarea
              rows={2}
              maxLength={240}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell others what you're focused on..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg btn-accent px-4 py-2 text-sm font-medium text-white transition disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </div>

      {/* Achievements Gallery */}
      <section className="mb-8">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <Award className="h-4 w-4 text-slate-500" />
          Achievements ({achievements.filter((a) => a.unlocked).length}/{achievements.length})
        </h2>
        <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
          {achievements.map((ach) => (
            <div
              key={ach.key}
              className="border-t border-slate-200 py-3 dark:border-slate-800"
            >
              <div className="flex items-start gap-3">
                <span className={ach.unlocked ? 'mt-0.5 text-emerald-600' : 'mt-0.5 text-slate-400'}>
                  {ach.unlocked ? <CheckCircle2 className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="text-[13px] font-medium">{ach.title}</h3>
                    <span className="shrink-0 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                      +{ach.rewardXP} XP
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{ach.description}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className={`h-full rounded-full ${ach.unlocked ? 'bg-emerald-600' : 'bg-taskflow-primary'}`}
                        style={{ width: `${ach.progressPercent}%` }}
                      />
                    </div>
                    <span className="text-[10px] tabular-nums text-slate-400">
                      {ach.currentValue}/{ach.requirementValue}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* XP Transaction History */}
      <section>
        <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
          <History className="h-4 w-4 text-slate-500" />
          Recent rewards
        </h2>
        {transactions.length === 0 ? (
          <p className="border-y border-slate-200 py-4 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
            No transactions yet.
          </p>
        ) : (
          <div className="divide-y border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {transactions.map((tx) => (
              <div key={tx._id} className="py-3 flex items-center justify-between text-sm">
                <div>
                  <p className="font-medium">{tx.description}</p>
                  <p className="text-xs text-slate-400">
                    {new Date(tx.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-3 font-bold text-xs">
                  {tx.amount > 0 && <span className="text-taskflow-primary">+{tx.amount} XP</span>}
                  {tx.coinsDelta !== 0 && (
                    <span className={tx.coinsDelta > 0 ? 'text-amber-500' : 'text-rose-500'}>
                      {tx.coinsDelta > 0 ? `+${tx.coinsDelta}` : tx.coinsDelta} Coins
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </Layout>
  );
}
