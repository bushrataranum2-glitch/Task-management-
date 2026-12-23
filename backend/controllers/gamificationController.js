const Task = require('../models/Task');
const User = require('../models/User');
const Achievement = require('../models/Achievement');
const Challenge = require('../models/Challenge');
const UserChallenge = require('../models/UserChallenge');
const XPTransaction = require('../models/XPTransaction');
const { getLevelInfo } = require('../utils/xpCalculator');
const {
  resolveCalendarDateKey,
  addDaysToDateKey,
  getEffectiveStreak,
  getWeekKeyFromDateKey,
} = require('../utils/streakCalculator');
const { REWARDS_CATALOG, ensureCatalogSeeded } = require('../utils/seedCatalog');
const { sanitizeUser } = require('./authController');

/**
 * GET /api/gamification/dashboard
 * Computes real-time dashboard & analytics statistics directly from MongoDB.
 */
const getDashboardData = async (req, res, next) => {
  try {
    await ensureCatalogSeeded();

    const user = await User.findById(req.user._id);
    const todayKey = resolveCalendarDateKey(req.headers['x-client-date']);
    const weekKey = getWeekKeyFromDateKey(todayKey);

    const [tasks, achievements, transactions, dailyChallenges, userChallenges] = await Promise.all([
      Task.find({ user: req.user._id }).sort({ createdAt: -1 }),
      Achievement.find({}),
      XPTransaction.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(12),
      Challenge.find({ type: 'daily' }),
      UserChallenge.find({ user: req.user._id, periodKey: todayKey }),
    ]);

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t) => t.status === 'Completed').length;
    const inProgressTasks = tasks.filter((t) => t.status === 'In Progress').length;
    const todoTasks = tasks.filter((t) => t.status === 'To Do').length;
    const pendingTasks = totalTasks - completedTasks;
    const overdueTasks = tasks.filter(
      (t) => t.status !== 'Completed' && t.dueDate && t.dueDate < todayKey
    ).length;

    const todaysTasks = tasks.filter((t) => t.dueDate === todayKey);
    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    // Upcoming deadlines (next 7 days, excluding completed)
    const nextWeekKey = addDaysToDateKey(todayKey, 7);
    const upcomingDeadlines = tasks
      .filter(
        (t) =>
          t.status !== 'Completed' &&
          t.dueDate &&
          t.dueDate >= todayKey &&
          t.dueDate <= nextWeekKey
      )
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 6);

    // Weekly productivity chart (last 7 calendar days)
    const weeklyProductivity = [];
    for (let i = 6; i >= 0; i--) {
      const dateKey = addDaysToDateKey(todayKey, -i);
      const dayLabel = new Date(`${dateKey}T00:00:00Z`).toLocaleDateString('en-US', {
        weekday: 'short',
        timeZone: 'UTC',
      });

      const completedOnDay = tasks.filter((t) => t.completedDateKey === dateKey).length;
      const createdOnDay = tasks.filter((t) => {
        if (!t.createdAt) return false;
        return t.createdAt.toISOString().slice(0, 10) === dateKey;
      }).length;

      weeklyProductivity.push({
        date: dateKey,
        day: dayLabel,
        completed: completedOnDay,
        created: createdOnDay,
      });
    }

    // Category breakdown
    const categories = ['Study', 'Work', 'Personal', 'Health', 'Projects'];
    const categoryBreakdown = categories.map((cat) => {
      const catTasks = tasks.filter((t) => t.category === cat);
      return {
        category: cat,
        total: catTasks.length,
        completed: catTasks.filter((t) => t.status === 'Completed').length,
      };
    });

    // Priority breakdown
    const priorities = ['Low', 'Medium', 'High', 'Urgent'];
    const priorityBreakdown = priorities.map((pri) => ({
      priority: pri,
      count: tasks.filter((t) => t.priority === pri).length,
    }));

    // Daily Goals mapped from daily challenges
    const ucMap = new Map(userChallenges.map((uc) => [uc.challengeKey, uc]));
    const dailyGoals = dailyChallenges.map((ch) => {
      const uc = ucMap.get(ch.key);
      return {
        key: ch.key,
        title: ch.title,
        description: ch.description,
        target: ch.target,
        progress: uc ? Math.min(ch.target, uc.progress) : 0,
        completed: uc ? uc.completed : false,
        rewardXP: ch.rewardXP,
        rewardCoins: ch.rewardCoins,
      };
    });

    const levelInfo = getLevelInfo(user.xp);
    const effectiveStreak = getEffectiveStreak(user, todayKey);

    res.json({
      todayKey,
      weekKey,
      stats: {
        totalTasks,
        completedTasks,
        todoTasks,
        inProgressTasks,
        pendingTasks,
        overdueTasks,
        todaysTasksCount: todaysTasks.length,
        completionRate,
        xp: user.xp,
        level: levelInfo.level,
        levelTitle: levelInfo.title,
        levelInfo,
        coins: user.coins,
        currentStreak: effectiveStreak,
        longestStreak: user.longestStreak,
        unlockedAchievementsCount: user.unlockedAchievements.length,
        totalAchievementsCount: achievements.length,
      },
      todaysTasks,
      recentTasks: tasks.slice(0, 5),
      upcomingDeadlines,
      weeklyProductivity,
      categoryBreakdown,
      priorityBreakdown,
      recentActivity: transactions,
      dailyGoals,
      user: sanitizeUser(user, todayKey),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/gamification/achievements
 */
const getAchievements = async (req, res, next) => {
  try {
    await ensureCatalogSeeded();
    const user = await User.findById(req.user._id);
    const catalog = await Achievement.find({}).sort({ requirementValue: 1 });
    const unlockedMap = new Map(
      user.unlockedAchievements.map((a) => [a.key, a.unlockedAt])
    );

    const achievements = catalog.map((ach) => {
      const unlockedAt = unlockedMap.get(ach.key) || null;
      let currentValue = 0;
      if (ach.requirementType === 'completed_tasks') currentValue = user.totalCompletedTasks;
      else if (ach.requirementType === 'streak')
        currentValue = Math.max(user.currentStreak, user.longestStreak);
      else if (ach.requirementType === 'early_bird') currentValue = user.earlyBirdCount || 0;
      else if (ach.requirementType === 'xp') currentValue = user.xp;
      else if (ach.requirementType === 'level') currentValue = user.level;

      return {
        key: ach.key,
        title: ach.title,
        description: ach.description,
        icon: ach.icon,
        category: ach.category,
        requirementType: ach.requirementType,
        requirementValue: ach.requirementValue,
        rewardXP: ach.rewardXP,
        rewardCoins: ach.rewardCoins,
        unlocked: Boolean(unlockedAt),
        unlockedAt,
        currentValue: Math.min(ach.requirementValue, currentValue),
        progressPercent: Math.min(
          100,
          Math.round((currentValue / ach.requirementValue) * 100)
        ),
      };
    });

    res.json({ achievements });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/gamification/transactions
 */
const getXPTransactions = async (req, res, next) => {
  try {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
    const transactions = await XPTransaction.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(limit);
    res.json({ transactions });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/gamification/rewards
 */
const getRewards = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    const rewards = REWARDS_CATALOG.map((item) => ({
      ...item,
      unlocked: user.unlockedRewards.includes(item.id),
      equipped:
        (item.type === 'theme' && user.equippedTheme === item.id) ||
        (item.type === 'title' && user.equippedTitle === item.value) ||
        (item.type === 'avatar' && user.avatar === item.value),
    }));

    res.json({
      coins: user.coins,
      rewards,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/gamification/rewards/:rewardId/unlock
 */
const unlockReward = async (req, res, next) => {
  try {
    const { rewardId } = req.params;
    const reward = REWARDS_CATALOG.find((r) => r.id === rewardId);
    if (!reward) {
      return res.status(404).json({ message: 'Reward item not found.' });
    }

    const user = await User.findById(req.user._id);
    if (user.unlockedRewards.includes(rewardId)) {
      return res.status(400).json({ message: 'You have already unlocked this reward.' });
    }
    if (user.coins < reward.cost) {
      return res.status(400).json({
        message: `Not enough coins. You need ${reward.cost} coins (balance: ${user.coins}).`,
      });
    }

    user.coins -= reward.cost;
    user.unlockedRewards.push(rewardId);

    if (reward.type === 'theme') user.equippedTheme = reward.id;
    else if (reward.type === 'title') user.equippedTitle = reward.value;
    else if (reward.type === 'avatar') user.avatar = reward.value;

    await user.save();

    await XPTransaction.create({
      user: user._id,
      amount: 0,
      coinsDelta: -reward.cost,
      type: 'reward_purchase',
      sourceId: reward.id,
      description: `Unlocked virtual reward: ${reward.name}`,
    });

    res.json({
      message: `Unlocked ${reward.name}!`,
      user: sanitizeUser(user, req.headers['x-client-date']),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/gamification/rewards/:rewardId/equip
 */
const equipReward = async (req, res, next) => {
  try {
    const { rewardId } = req.params;
    const reward = REWARDS_CATALOG.find((r) => r.id === rewardId);
    if (!reward) {
      return res.status(404).json({ message: 'Reward item not found.' });
    }

    const user = await User.findById(req.user._id);
    if (!user.unlockedRewards.includes(rewardId)) {
      return res.status(403).json({ message: 'You must unlock this reward first.' });
    }

    if (reward.type === 'theme') user.equippedTheme = reward.id;
    else if (reward.type === 'title') user.equippedTitle = reward.value;
    else if (reward.type === 'avatar') user.avatar = reward.value;

    await user.save();
    res.json({
      message: `Equipped ${reward.name}!`,
      user: sanitizeUser(user, req.headers['x-client-date']),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/gamification/leaderboard
 * Publicly safe leaderboard (never exposes emails, bios, or private tasks).
 */
const getLeaderboard = async (req, res, next) => {
  try {
    const todayKey = resolveCalendarDateKey(req.headers['x-client-date']);
    const users = await User.find({})
      .select(
        'username avatar xp level equippedTitle totalCompletedTasks currentStreak lastCompletedDate'
      )
      .sort({ xp: -1, totalCompletedTasks: -1 })
      .limit(25);

    const leaderboard = users.map((u, idx) => {
      const levelInfo = getLevelInfo(u.xp);
      return {
        rank: idx + 1,
        id: u._id,
        username: u.username,
        avatar: u.avatar,
        level: levelInfo.level,
        levelTitle: levelInfo.title,
        equippedTitle: u.equippedTitle,
        xp: u.xp,
        totalCompletedTasks: u.totalCompletedTasks,
        currentStreak: getEffectiveStreak(u, todayKey),
        isCurrentUser: u._id.toString() === req.user._id.toString(),
      };
    });

    res.json({ leaderboard });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDashboardData,
  getAchievements,
  getXPTransactions,
  getRewards,
  unlockReward,
  equipReward,
  getLeaderboard,
};
