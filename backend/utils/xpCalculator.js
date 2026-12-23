const PRIORITY_XP = {
  Low: 10,
  Medium: 20,
  High: 30,
  Urgent: 40,
};

const PRIORITY_COINS = {
  Low: 5,
  Medium: 10,
  High: 15,
  Urgent: 25,
};

const LEVEL_THRESHOLDS = [
  { level: 1, title: 'Beginner', minXP: 0 },
  { level: 2, title: 'Focused', minXP: 100 },
  { level: 3, title: 'Achiever', minXP: 250 },
  { level: 4, title: 'Productivity Pro', minXP: 500 },
  { level: 5, title: 'Master Planner', minXP: 900 },
  { level: 6, title: 'Grand Strategist', minXP: 1400 },
  { level: 7, title: 'Task Legend', minXP: 2000 },
];

function getThresholdForLevel(level) {
  const preset = LEVEL_THRESHOLDS.find((item) => item.level === level);
  if (preset) return preset;
  const extraLevels = level - 7;
  return {
    level,
    title: `Task Legend ${level - 6}`,
    minXP: 2000 + extraLevels * 750,
  };
}

function calculateLevelFromXP(xp = 0) {
  const safeXP = Math.max(0, Number(xp) || 0);
  let level = 1;
  while (safeXP >= getThresholdForLevel(level + 1).minXP) {
    level += 1;
  }
  return level;
}

function getLevelInfo(xp = 0) {
  const safeXP = Math.max(0, Number(xp) || 0);
  const level = calculateLevelFromXP(safeXP);
  const current = getThresholdForLevel(level);
  const next = getThresholdForLevel(level + 1);

  const xpIntoLevel = safeXP - current.minXP;
  const xpSpan = next.minXP - current.minXP;
  const xpToNext = Math.max(0, next.minXP - safeXP);
  const progressPercent =
    xpSpan > 0 ? Math.min(100, Math.round((xpIntoLevel / xpSpan) * 100)) : 100;

  return {
    level: current.level,
    title: current.title,
    totalXP: safeXP,
    currentLevelMinXP: current.minXP,
    nextLevelXP: next.minXP,
    xpIntoLevel,
    xpSpan,
    xpToNext,
    progressPercent,
  };
}

function getTaskRewards(priority = 'Medium') {
  return {
    xp: PRIORITY_XP[priority] || PRIORITY_XP.Medium,
    coins: PRIORITY_COINS[priority] || PRIORITY_COINS.Medium,
  };
}

module.exports = {
  PRIORITY_XP,
  PRIORITY_COINS,
  LEVEL_THRESHOLDS,
  getThresholdForLevel,
  calculateLevelFromXP,
  getLevelInfo,
  getTaskRewards,
};
