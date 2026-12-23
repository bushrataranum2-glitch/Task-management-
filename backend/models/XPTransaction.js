const mongoose = require('mongoose');

const xpTransactionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    coinsDelta: {
      type: Number,
      default: 0,
    },
    type: {
      type: String,
      enum: [
        'task_complete',
        'achievement',
        'challenge',
        'streak_milestone',
        'reward_purchase',
      ],
      required: true,
    },
    sourceId: {
      type: String,
      default: null,
    },
    description: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

xpTransactionSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('XPTransaction', xpTransactionSchema);
