const STREAK_MILESTONES = [
  { days: 3, xp: 30, coins: 20, label: '3-Day Consistency Bonus' },
  { days: 7, xp: 75, coins: 50, label: '7-Day Dedicated Streak Bonus' },
  { days: 14, xp: 150, coins: 100, label: '14-Day Unstoppable Bonus' },
  { days: 30, xp: 350, coins: 250, label: '30-Day Mastery Streak Bonus' },
];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses YYYY-MM-DD safely into UTC midnight timestamp to avoid DST/timezone drift.
 */
function parseDateKeyToUTC(dateKey) {
  if (!dateKey || !DATE_RE.test(dateKey)) return null;
  const [y, m, d] = dateKey.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function formatUTCToDateKey(dateObj) {
  const y = dateObj.getUTCFullYear();
  const m = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function diffCalendarDays(earlierKey, laterKey) {
  const t1 = parseDateKeyToUTC(earlierKey);
  const t2 = parseDateKeyToUTC(laterKey);
  if (t1 === null || t2 === null) return null;
  return Math.round((t2 - t1) / (1000 * 60 * 60 * 24));
}

/**
 * Validates an optional client-provided YYYY-MM-DD local date key against server UTC
 * (must be within +/- 1 calendar day) so users get accurate local dates without spoofing.
 */
function resolveCalendarDateKey(clientDateKey) {
  const serverToday = formatUTCToDateKey(new Date());
  if (!clientDateKey || !DATE_RE.test(clientDateKey)) {
    return serverToday;
  }
  const diff = diffCalendarDays(serverToday, clientDateKey);
  if (diff === null || Math.abs(diff) > 1) {
    return serverToday;
  }
  return clientDateKey;
}

/**
 * Returns ISO week key like "2026-W50" from a YYYY-MM-DD calendar date key.
 */
function getWeekKeyFromDateKey(dateKey) {
  const utcMs = parseDateKeyToUTC(dateKey) ?? Date.now();
  const date = new Date(utcMs);
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((date - yearStart) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/**
 * Evaluates current streak considering today's date (resets to 0 if gap > 1 day).
 */
function getEffectiveStreak(user, todayKey) {
  if (!user.lastCompletedDate) return 0;
  const gap = diffCalendarDays(user.lastCompletedDate, todayKey);
  if (gap === null || gap > 1) return 0;
  return user.currentStreak || 0;
}

/**
 * Updates user's daily streak upon completing a task on `dateKey`.
 * Returns newly achieved streak milestones (if any).
 */
function updateStreakForCompletion(user, dateKey) {
  const milestonesReached = [];

  if (!user.activeDates.includes(dateKey)) {
    user.activeDates.push(dateKey);
    if (user.activeDates.length > 90) {
      user.activeDates = user.activeDates.slice(-90);
    }
  }

  if (user.lastCompletedDate === dateKey) {
    return { streakUpdated: false, milestonesReached };
  }

  const gap = user.lastCompletedDate
    ? diffCalendarDays(user.lastCompletedDate, dateKey)
    : null;

  if (gap === 1) {
    user.currentStreak = (user.currentStreak || 0) + 1;
  } else if (gap === null || gap > 1) {
    user.currentStreak = 1;
  } else if (gap < 0) {
    // Completed with an earlier boundary key; do not regress current streak
    return { streakUpdated: false, milestonesReached };
  }

  user.lastCompletedDate = dateKey;
  if (user.currentStreak > (user.longestStreak || 0)) {
    user.longestStreak = user.currentStreak;
  }

  for (const milestone of STREAK_MILESTONES) {
    if (
      user.currentStreak >= milestone.days &&
      !user.streakMilestonesClaimed.includes(milestone.days)
    ) {
      user.streakMilestonesClaimed.push(milestone.days);
      milestonesReached.push(milestone);
    }
  }

  return { streakUpdated: true, milestonesReached };
}

function addDaysToDateKey(dateKey, daysToAdd) {
  const utc = parseDateKeyToUTC(dateKey);
  if (utc === null) return '';
  const dt = new Date(utc);
  dt.setUTCDate(dt.getUTCDate() + daysToAdd);
  return formatUTCToDateKey(dt);
}

function addMonthsToDateKey(dateKey, monthsToAdd) {
  const utc = parseDateKeyToUTC(dateKey);
  if (utc === null) return '';
  const dt = new Date(utc);
  dt.setUTCMonth(dt.getUTCMonth() + monthsToAdd);
  return formatUTCToDateKey(dt);
}

module.exports = {
  STREAK_MILESTONES,
  parseDateKeyToUTC,
  formatUTCToDateKey,
  diffCalendarDays,
  resolveCalendarDateKey,
  getWeekKeyFromDateKey,
  getEffectiveStreak,
  updateStreakForCompletion,
  addDaysToDateKey,
  addMonthsToDateKey,
};
