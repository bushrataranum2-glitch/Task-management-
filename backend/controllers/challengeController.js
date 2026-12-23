const Challenge = require('../models/Challenge');
const UserChallenge = require('../models/UserChallenge');
const User = require('../models/User');
const { ensureCatalogSeeded } = require('../utils/seedCatalog');
const {
  resolveCalendarDateKey,
  getWeekKeyFromDateKey,
  getEffectiveStreak,
} = require('../utils/streakCalculator');

/**
 * GET /api/challenges
 * Returns daily and weekly productivity challenges with live backend progress.
 */
const getChallenges = async (req, res, next) => {
  try {
    await ensureCatalogSeeded();

    const todayKey = resolveCalendarDateKey(req.headers['x-client-date']);
    const weekKey = getWeekKeyFromDateKey(todayKey);

    const [user, catalog, userChallenges] = await Promise.all([
      User.findById(req.user._id),
      Challenge.find({}).sort({ type: 1, target: 1 }),
      UserChallenge.find({
        user: req.user._id,
        $or: [{ periodKey: todayKey }, { periodKey: weekKey }],
      }),
    ]);

    const ucMap = new Map(
      userChallenges.map((uc) => [`${uc.challengeKey}:${uc.periodKey}`, uc])
    );

    const effectiveStreak = getEffectiveStreak(user, todayKey);

    const challenges = catalog.map((ch) => {
      const periodKey = ch.type === 'daily' ? todayKey : weekKey;
      const uc = ucMap.get(`${ch.key}:${periodKey}`);

      let progress = uc ? uc.progress : 0;
      if (ch.metric === 'streak_days') {
        progress = Math.max(progress, effectiveStreak);
      }

      const clampedProgress = Math.min(ch.target, progress);
      const completed = uc ? uc.completed : clampedProgress >= ch.target;

      return {
        key: ch.key,
        title: ch.title,
        description: ch.description,
        type: ch.type,
        metric: ch.metric,
        target: ch.target,
        progress: clampedProgress,
        progressPercent: Math.round((clampedProgress / ch.target) * 100),
        completed,
        claimed: uc ? uc.claimed : false,
        rewardXP: ch.rewardXP,
        rewardCoins: ch.rewardCoins,
        periodKey,
      };
    });

    res.json({
      todayKey,
      weekKey,
      daily: challenges.filter((c) => c.type === 'daily'),
      weekly: challenges.filter((c) => c.type === 'weekly'),
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getChallenges,
};
