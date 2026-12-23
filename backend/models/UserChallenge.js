const mongoose = require('mongoose');

const userChallengeSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    challenge: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Challenge',
      required: true,
    },
    challengeKey: {
      type: String,
      required: true,
    },
    periodKey: {
      type: String,
      required: true,
    },
    progress: {
      type: Number,
      default: 0,
      min: 0,
    },
    completed: {
      type: Boolean,
      default: false,
    },
    claimed: {
      type: Boolean,
      default: false,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

userChallengeSchema.index(
  { user: 1, challengeKey: 1, periodKey: 1 },
  { unique: true }
);

module.exports = mongoose.model('UserChallenge', userChallengeSchema);
