const Achievement = require('../models/Achievement');
const Challenge = require('../models/Challenge');

const DEFAULT_ACHIEVEMENTS = [
  {
    key: 'first_task',
    title: 'First Task',
    description: 'Complete your very first task in TaskFlow.',
    icon: 'check-circle',
    category: 'tasks',
    requirementType: 'completed_tasks',
    requirementValue: 1,
    rewardXP: 20,
    rewardCoins: 15,
  },
  {
    key: 'getting_started',
    title: 'Getting Started',
    description: 'Complete 5 tasks to build momentum.',
    icon: 'rocket',
    category: 'tasks',
    requirementType: 'completed_tasks',
    requirementValue: 5,
    rewardXP: 40,
    rewardCoins: 25,
  },
  {
    key: 'consistent',
    title: 'Consistent',
    description: 'Maintain a 3-day productivity streak.',
    icon: 'flame',
    category: 'streak',
    requirementType: 'streak',
    requirementValue: 3,
    rewardXP: 50,
    rewardCoins: 30,
  },
  {
    key: 'dedicated',
    title: 'Dedicated',
    description: 'Maintain a 7-day productivity streak.',
    icon: 'zap',
    category: 'streak',
    requirementType: 'streak',
    requirementValue: 7,
    rewardXP: 100,
    rewardCoins: 60,
  },
  {
    key: 'early_bird',
    title: 'Early Bird',
    description: 'Complete a task before its scheduled deadline.',
    icon: 'sunrise',
    category: 'special',
    requirementType: 'early_bird',
    requirementValue: 1,
    rewardXP: 30,
    rewardCoins: 20,
  },
  {
    key: 'productivity_master',
    title: 'Productivity Master',
    description: 'Complete 50 tasks across your workspace.',
    icon: 'award',
    category: 'tasks',
    requirementType: 'completed_tasks',
    requirementValue: 50,
    rewardXP: 200,
    rewardCoins: 120,
  },
  {
    key: 'task_champion',
    title: 'Task Champion',
    description: 'Complete 100 tasks and join the TaskFlow elite.',
    icon: 'crown',
    category: 'tasks',
    requirementType: 'completed_tasks',
    requirementValue: 100,
    rewardXP: 400,
    rewardCoins: 250,
  },
  {
    key: 'level_pro',
    title: 'Productivity Pro',
    description: 'Reach Level 4 (500 XP) on your TaskFlow journey.',
    icon: 'star',
    category: 'xp',
    requirementType: 'level',
    requirementValue: 4,
    rewardXP: 75,
    rewardCoins: 50,
  },
];

const DEFAULT_CHALLENGES = [
  {
    key: 'daily_three_tasks',
    title: 'Daily Hat-Trick',
    description: 'Complete 3 tasks today.',
    type: 'daily',
    metric: 'tasks_completed',
    target: 3,
    rewardXP: 45,
    rewardCoins: 25,
  },
  {
    key: 'daily_high_priority',
    title: 'Priority Striker',
    description: 'Complete 1 High or Urgent priority task today.',
    type: 'daily',
    metric: 'high_priority_completed',
    target: 1,
    rewardXP: 35,
    rewardCoins: 20,
  },
  {
    key: 'daily_on_time',
    title: 'Beat the Clock',
    description: 'Complete 2 tasks on or before their due date today.',
    type: 'daily',
    metric: 'on_time_completed',
    target: 2,
    rewardXP: 40,
    rewardCoins: 25,
  },
  {
    key: 'weekly_twenty_tasks',
    title: 'Weekly Sprint',
    description: 'Complete 20 tasks this week.',
    type: 'weekly',
    metric: 'tasks_completed',
    target: 20,
    rewardXP: 200,
    rewardCoins: 120,
  },
  {
    key: 'weekly_five_streak',
    title: 'Five-Day Focus',
    description: 'Maintain at least a 5-day streak this week.',
    type: 'weekly',
    metric: 'streak_days',
    target: 5,
    rewardXP: 150,
    rewardCoins: 90,
  },
  {
    key: 'weekly_priority_five',
    title: 'Heavy Lifter',
    description: 'Complete 5 High or Urgent priority tasks this week.',
    type: 'weekly',
    metric: 'high_priority_completed',
    target: 5,
    rewardXP: 120,
    rewardCoins: 75,
  },
];

const REWARDS_CATALOG = [
  {
    id: 'theme-classic',
    name: 'Classic TaskFlow Blue',
    description: 'Signature TaskFlow cobalt and slate aesthetic.',
    type: 'theme',
    cost: 0,
    previewColor: '#2563eb',
  },
  {
    id: 'theme-emerald',
    name: 'Emerald Focus',
    description: 'Vibrant emerald accents for calm deep work.',
    type: 'theme',
    cost: 40,
    previewColor: '#10b981',
  },
  {
    id: 'theme-violet',
    name: 'Royal Amethyst',
    description: 'Rich violet highlight theme for master planners.',
    type: 'theme',
    cost: 80,
    previewColor: '#7c3aed',
  },
  {
    id: 'theme-sunset',
    name: 'Sunset Amber',
    description: 'Warm amber energy accent palette.',
    type: 'theme',
    cost: 120,
    previewColor: '#f59e0b',
  },
  {
    id: 'title-sprinter',
    name: 'Title: Sprint Runner',
    description: 'Display the "Sprint Runner" badge on your profile & leaderboard.',
    type: 'title',
    value: 'Sprint Runner',
    cost: 50,
    previewColor: '#06b6d4',
  },
  {
    id: 'title-architect',
    name: 'Title: Flow Architect',
    description: 'Display the prestigious "Flow Architect" title.',
    type: 'title',
    value: 'Flow Architect',
    cost: 150,
    previewColor: '#ec4899',
  },
  {
    id: 'avatar-crown',
    name: 'Golden Crown Avatar',
    description: 'Unlock the exclusive Crown avatar icon.',
    type: 'avatar',
    value: 'avatar-crown',
    cost: 100,
    previewColor: '#eab308',
  },
];

let catalogSeeded = false;

async function ensureCatalogSeeded() {
  if (catalogSeeded) return;
  for (const item of DEFAULT_ACHIEVEMENTS) {
    await Achievement.updateOne({ key: item.key }, { $set: item }, { upsert: true });
  }
  for (const ch of DEFAULT_CHALLENGES) {
    await Challenge.updateOne({ key: ch.key }, { $set: ch }, { upsert: true });
  }
  catalogSeeded = true;
}

module.exports = {
  DEFAULT_ACHIEVEMENTS,
  DEFAULT_CHALLENGES,
  REWARDS_CATALOG,
  ensureCatalogSeeded,
};
