const User = require('../models/User');
const Task = require('../models/Task');
const XPTransaction = require('../models/XPTransaction');
const { sanitizeUser } = require('./authController');

/**
 * GET /api/users/profile
 */
const getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const [totalTasks, completedTasks, inProgressTasks, transactions] = await Promise.all([
      Task.countDocuments({ user: user._id }),
      Task.countDocuments({ user: user._id, status: 'Completed' }),
      Task.countDocuments({ user: user._id, status: 'In Progress' }),
      XPTransaction.find({ user: user._id }).sort({ createdAt: -1 }).limit(15),
    ]);

    res.json({
      user: sanitizeUser(user, req.headers['x-client-date']),
      stats: {
        totalTasks,
        completedTasks,
        inProgressTasks,
        todoTasks: Math.max(0, totalTasks - completedTasks - inProgressTasks),
        completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
      },
      recentTransactions: transactions,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/users/profile
 */
const updateProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const {
      username,
      email,
      avatar,
      bio,
      notificationsEnabled,
      themePreference,
      equippedTitle,
      equippedTheme,
    } = req.body;

    if (username !== undefined) {
      const trimmed = String(username).trim();
      if (trimmed.length < 3) {
        return res.status(400).json({ message: 'Username must be at least 3 characters.' });
      }
      const existing = await User.findOne({ username: trimmed, _id: { $ne: user._id } });
      if (existing) {
        return res.status(409).json({ message: 'Username is already taken.' });
      }
      user.username = trimmed;
    }

    if (email !== undefined) {
      const normalized = String(email).trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(normalized)) {
        return res.status(400).json({ message: 'Please provide a valid email address.' });
      }
      const existing = await User.findOne({ email: normalized, _id: { $ne: user._id } });
      if (existing) {
        return res.status(409).json({ message: 'Email is already in use.' });
      }
      user.email = normalized;
    }

    if (avatar !== undefined) {
      user.avatar = String(avatar).trim() || 'avatar-1';
    }
    if (bio !== undefined) {
      user.bio = String(bio).trim().slice(0, 240);
    }
    if (notificationsEnabled !== undefined) {
      user.notificationsEnabled = Boolean(notificationsEnabled);
    }
    if (
      themePreference !== undefined &&
      ['light', 'dark', 'system'].includes(themePreference)
    ) {
      user.themePreference = themePreference;
    }
    if (equippedTitle !== undefined) {
      user.equippedTitle = String(equippedTitle).trim();
    }
    if (equippedTheme !== undefined && user.unlockedRewards.includes(equippedTheme)) {
      user.equippedTheme = equippedTheme;
    }

    await user.save();

    res.json({
      message: 'Profile updated successfully.',
      user: sanitizeUser(user, req.headers['x-client-date']),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/users/password
 */
const updatePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current and new password are required.' });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters.' });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user || !(await user.matchPassword(String(currentPassword)))) {
      return res.status(401).json({ message: 'Current password is incorrect.' });
    }

    user.password = String(newPassword);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    res.json({ message: 'Password updated successfully.' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProfile,
  updateProfile,
  updatePassword,
};
