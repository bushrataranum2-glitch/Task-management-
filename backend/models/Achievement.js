const mongoose = require('mongoose');

const achievementSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
    },
    title: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      required: true,
    },
    icon: {
      type: String,
      default: 'trophy',
    },
    category: {
      type: String,
      enum: ['tasks', 'streak', 'xp', 'special'],
      default: 'tasks',
    },
    requirementType: {
      type: String,
      enum: ['completed_tasks', 'streak', 'xp', 'early_bird', 'level'],
      required: true,
    },
    requirementValue: {
      type: Number,
      required: true,
    },
    rewardXP: {
      type: Number,
      default: 25,
    },
    rewardCoins: {
      type: Number,
      default: 15,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Achievement', achievementSchema);
