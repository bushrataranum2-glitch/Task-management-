const mongoose = require('mongoose');

const challengeSchema = new mongoose.Schema(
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
    type: {
      type: String,
      enum: ['daily', 'weekly'],
      required: true,
    },
    metric: {
      type: String,
      enum: [
        'tasks_completed',
        'high_priority_completed',
        'on_time_completed',
        'streak_days',
      ],
      required: true,
    },
    target: {
      type: Number,
      required: true,
      min: 1,
    },
    rewardXP: {
      type: Number,
      required: true,
    },
    rewardCoins: {
      type: Number,
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Challenge', challengeSchema);
