const Achievement = require('../models/Achievement');
const Challenge = require('../models/Challenge');
const UserChallenge = require('../models/UserChallenge');
const XPTransaction = require('../models/XPTransaction');
const { calculateLevelFromXP, getLevelInfo, getTaskRewards } = require('./xpCalculator');
const {
  resolveCalendarDateKey,
  getWeekKeyFromDateKey,
  updateStreakForCompletion,
  diffCalendarDays,
} = require('./streakCalculator');
const { ensureCatalogSeeded } = require('./seedCatalog');

/**
 * Processes task completion gamification atomically per task:
 * - Awards XP & Coins strictly ONCE per task (guarded by task.xpAwarded)
 * - Updates daily streak & awards milestone bonuses
 * - Evaluates & unlocks achievements
 * - Updates daily & weekly challenges and grants challenge rewards on completion
 * - Records XPTransaction entries
 */
async function processTaskCompletionGamification(user, task, clientDateKey) {
  await ensureCatalogSeeded();

  const todayKey = resolveCalendarDateKey(clientDateKey);
  const weekKey = getWeekKeyFromDateKey(todayKey);

  const summary = {
    xpGained: 0,
    coinsGained: 0,
    leveledUp: false,
    previousLevel: user.level,
    newLevel: user.level,
    levelTitle: getLevelInfo(user.xp).title,
    unlockedAchievements: [],
    completedChallenges: [],
    milestonesReached: [],
    alreadyRewarded: false,
  };

  if (task.xpAwarded) {
    summary.alreadyRewarded = true;
    return summary;
  }

  const rewards = getTaskRewards(task.priority);
  task.xpAwarded = true;
  task.xpEarned = rewards.xp;
  task.coinsEarned = rewards.coins;
  task.completedAt = new Date();
  task.completedDateKey = todayKey;

  user.xp += rewards.xp;
  user.coins += rewards.coins;
  user.totalCompletedTasks += 1;
  summary.xpGained += rewards.xp;
  summary.coinsGained += rewards.coins;

  // Check Early Bird (completed strictly before dueDate, or on/before if dueDate is set in future/today)
  let isOnTime = false;
  if (task.dueDate) {
    const daysRemaining = diffCalendarDays(todayKey, task.dueDate);
    if (daysRemaining !== null && daysRemaining >= 0) {
      isOnTime = true;
      if (daysRemaining > 0) {
        user.earlyBirdCount = (user.earlyBirdCount || 0) + 1;
      } else {
        // Completing on or before deadline counts toward Early Bird if dueDate >= today
        user.earlyBirdCount = (user.earlyBirdCount || 0) + 1;
      }
    }
  }

  await XPTransaction.create({
    user: user._id,
    amount: rewards.xp,
    coinsDelta: rewards.coins,
    type: 'task_complete',
    sourceId: String(task._id),
    description: `Completed "${task.title}" (${task.priority} priority)`,
  });

  // Update Streak
  const { milestonesReached } = updateStreakForCompletion(user, todayKey);
  for (const m of milestonesReached) {
    user.xp += m.xp;
    user.coins += m.coins;
    summary.xpGained += m.xp;
    summary.coinsGained += m.coins;
    summary.milestonesReached.push(m);

    await XPTransaction.create({
      user: user._id,
      amount: m.xp,
      coinsDelta: m.coins,
      type: 'streak_milestone',
      sourceId: `streak-${m.days}`,
      description: `${m.label} (${m.days} days)`,
    });
  }

  // Update Challenges progress for daily & weekly periods
  const challenges = await Challenge.find({});
  const isHighPriority = task.priority === 'High' || task.priority === 'Urgent';

  for (const ch of challenges) {
    const periodKey = ch.type === 'daily' ? todayKey : weekKey;
    let uc = await UserChallenge.findOne({
      user: user._id,
      challengeKey: ch.key,
      periodKey,
    });

    if (!uc) {
      uc = new UserChallenge({
        user: user._id,
        challenge: ch._id,
        challengeKey: ch.key,
        periodKey,
        progress: 0,
      });
    }

    let delta = 0;
    if (ch.metric === 'tasks_completed') delta = 1;
    else if (ch.metric === 'high_priority_completed' && isHighPriority) delta = 1;
    else if (ch.metric === 'on_time_completed' && isOnTime) delta = 1;
    else if (ch.metric === 'streak_days') {
      uc.progress = Math.max(uc.progress, user.currentStreak);
    }

    if (delta > 0) {
      uc.progress += delta;
    }

    if (!uc.completed && uc.progress >= ch.target) {
      uc.completed = true;
      uc.claimed = true;
      uc.completedAt = new Date();
      user.xp += ch.rewardXP;
      user.coins += ch.rewardCoins;
      summary.xpGained += ch.rewardXP;
      summary.coinsGained += ch.rewardCoins;
      summary.completedChallenges.push({
        key: ch.key,
        title: ch.title,
        rewardXP: ch.rewardXP,
        rewardCoins: ch.rewardCoins,
      });

      await XPTransaction.create({
        user: user._id,
        amount: ch.rewardXP,
        coinsDelta: ch.rewardCoins,
        type: 'challenge',
        sourceId: `${ch.key}:${periodKey}`,
        description: `Challenge completed: ${ch.title}`,
      });
    }

    await uc.save();
  }

  // Check Achievements (including level-based after XP additions)
  const tentativeLevel = calculateLevelFromXP(user.xp);
  const allAchievements = await Achievement.find({});
  const unlockedKeys = new Set(user.unlockedAchievements.map((a) => a.key));

  for (const ach of allAchievements) {
    if (unlockedKeys.has(ach.key)) continue;

    let met = false;
    if (ach.requirementType === 'completed_tasks') {
      met = user.totalCompletedTasks >= ach.requirementValue;
    } else if (ach.requirementType === 'streak') {
      met =
        user.currentStreak >= ach.requirementValue ||
        user.longestStreak >= ach.requirementValue;
    } else if (ach.requirementType === 'early_bird') {
      met = (user.earlyBirdCount || 0) >= ach.requirementValue;
    } else if (ach.requirementType === 'xp') {
      met = user.xp >= ach.requirementValue;
    } else if (ach.requirementType === 'level') {
      met = tentativeLevel >= ach.requirementValue;
    }

    if (met) {
      user.unlockedAchievements.push({ key: ach.key, unlockedAt: new Date() });
      unlockedKeys.add(ach.key);
      user.xp += ach.rewardXP;
      user.coins += ach.rewardCoins;
      summary.xpGained += ach.rewardXP;
      summary.coinsGained += ach.rewardCoins;
      summary.unlockedAchievements.push({
        key: ach.key,
        title: ach.title,
        description: ach.description,
        icon: ach.icon,
        rewardXP: ach.rewardXP,
        rewardCoins: ach.rewardCoins,
      });

      await XPTransaction.create({
        user: user._id,
        amount: ach.rewardXP,
        coinsDelta: ach.rewardCoins,
        type: 'achievement',
        sourceId: ach.key,
        description: `Achievement unlocked: ${ach.title}`,
      });
    }
  }

  // Final Level calculation
  const finalLevelInfo = getLevelInfo(user.xp);
  if (finalLevelInfo.level > summary.previousLevel) {
    summary.leveledUp = true;
  }
  user.level = finalLevelInfo.level;
  summary.newLevel = finalLevelInfo.level;
  summary.levelTitle = finalLevelInfo.title;

  await user.save();
  await task.save();

  return summary;
}

module.exports = {
  processTaskCompletionGamification,
};
