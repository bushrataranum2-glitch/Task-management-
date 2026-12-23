const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      trim: true,
      minlength: [3, 'Username must be at least 3 characters'],
      maxlength: [30, 'Username cannot exceed 30 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      maxlength: [128, 'Password cannot exceed 128 characters'],
      select: false,
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    passwordChangedAt: {
      type: Date,
      default: null,
    },
    tokenVersion: {
      type: Number,
      default: 0,
      min: 0,
    },
    avatar: {
      type: String,
      default: 'avatar-1',
    },
    bio: {
      type: String,
      default: '',
      maxlength: [240, 'Bio cannot exceed 240 characters'],
    },
    xp: {
      type: Number,
      default: 0,
      min: 0,
    },
    level: {
      type: Number,
      default: 1,
      min: 1,
    },
    coins: {
      type: Number,
      default: 0,
      min: 0,
    },
    currentStreak: {
      type: Number,
      default: 0,
      min: 0,
    },
    longestStreak: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastCompletedDate: {
      type: String,
      default: null,
    },
    activeDates: {
      type: [String],
      default: [],
    },
    streakMilestonesClaimed: {
      type: [Number],
      default: [],
    },
    totalCompletedTasks: {
      type: Number,
      default: 0,
      min: 0,
    },
    earlyBirdCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    unlockedAchievements: [
      {
        key: { type: String, required: true },
        unlockedAt: { type: Date, default: Date.now },
      },
    ],
    unlockedRewards: {
      type: [String],
      default: ['theme-classic'],
    },
    equippedTitle: {
      type: String,
      default: 'Beginner',
    },
    equippedTheme: {
      type: String,
      default: 'theme-classic',
    },
    notificationsEnabled: {
      type: Boolean,
      default: true,
    },
    themePreference: {
      type: String,
      enum: ['light', 'dark', 'system'],
      default: 'system',
    },
    migratedLocalTasks: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
