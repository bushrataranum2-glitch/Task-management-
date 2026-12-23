const jwt = require('jsonwebtoken');
const isEmail = require('validator/lib/isEmail');
const User = require('../models/User');
const { getJwtSecret } = require('../middleware/authMiddleware');
const { getLevelInfo } = require('../utils/xpCalculator');
const { getEffectiveStreak, resolveCalendarDateKey } = require('../utils/streakCalculator');
const {
  DisposableDomainListUnavailableError,
  isDisposableEmail,
} = require('../utils/disposableEmailDomains');

const COMMON_DOMAIN_TYPOS = {
  'gmail.comm': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmial.com': 'gmail.com',
  'yahooo.com': 'yahoo.com',
  'yaho.com': 'yahoo.com',
  'outlok.com': 'outlook.com',
  'hotmial.com': 'hotmail.com',
};

function generateToken(user) {
  return jwt.sign(
    { id: user._id, tokenVersion: user.tokenVersion || 0 },
    getJwtSecret(),
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    }
  );
}

function sanitizeUser(user, clientDateKey) {
  const todayKey = resolveCalendarDateKey(clientDateKey);
  const effectiveStreak = getEffectiveStreak(user, todayKey);
  const levelInfo = getLevelInfo(user.xp);

  return {
    id: user._id,
    username: user.username,
    email: user.email,
    avatar: user.avatar,
    bio: user.bio,
    xp: user.xp,
    level: levelInfo.level,
    levelInfo,
    coins: user.coins,
    currentStreak: effectiveStreak,
    longestStreak: user.longestStreak,
    lastCompletedDate: user.lastCompletedDate,
    activeDates: user.activeDates,
    totalCompletedTasks: user.totalCompletedTasks,
    unlockedAchievements: user.unlockedAchievements,
    unlockedRewards: user.unlockedRewards,
    equippedTitle: user.equippedTitle,
    equippedTheme: user.equippedTheme,
    notificationsEnabled: user.notificationsEnabled,
    themePreference: user.themePreference,
    migratedLocalTasks: user.migratedLocalTasks,
    createdAt: user.createdAt,
  };
}

/**
 * POST /api/auth/register
 */
const registerUser = async (req, res, next) => {
  try {
    const { username, email, password } =
      req.body && typeof req.body === 'object' ? req.body : {};

    if (
      typeof username !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string'
    ) {
      return res.status(400).json({
        message: 'Username, email, and password are required.',
      });
    }

    const trimmedUsername = username.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (trimmedUsername.length < 3 || trimmedUsername.length > 30) {
      return res.status(400).json({
        message:
          trimmedUsername.length < 3
            ? 'Username must be at least 3 characters.'
            : 'Username cannot exceed 30 characters.',
      });
    }

    if (!isEmail(normalizedEmail)) {
      return res.status(400).json({
        message: 'Please enter a valid email address.',
      });
    }

    const [emailName, domain] = normalizedEmail.split('@');
    const suggestedDomain = COMMON_DOMAIN_TYPOS[domain];

    if (suggestedDomain) {
      return res.status(400).json({
        message: `This email domain may be misspelled. Did you mean ${emailName}@${suggestedDomain}?`,
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: 'Password must be at least 8 characters.',
      });
    }

    if (password.length > 128) {
      return res.status(400).json({
        message: 'Password cannot exceed 128 characters.',
      });
    }

    const existingEmail = await User.findOne({ email: normalizedEmail });
    if (existingEmail) {
      return res.status(409).json({
        message: 'Email already exists',
      });
    }

    const existingUsername = await User.findOne({ username: trimmedUsername });
    if (existingUsername) {
      return res.status(409).json({
        message: 'This username is already taken.',
      });
    }

    if (await isDisposableEmail(normalizedEmail)) {
      return res.status(400).json({
        message:
          'Temporary or disposable email addresses are not allowed. Please use a permanent email address.',
      });
    }

    const user = await User.create({
      username: trimmedUsername,
      email: normalizedEmail,
      password,
    });

    return res.status(201).json({
      token: generateToken(user),
      user: sanitizeUser(user, req.headers['x-client-date']),
    });
  } catch (error) {
    if (error instanceof DisposableDomainListUnavailableError) {
      return res.status(503).json({
        message: error.message,
      });
    }

    if (error.code === 11000) {
      const duplicateFields = [
        ...Object.keys(error.keyPattern || {}),
        ...Object.keys(error.keyValue || {}),
      ];

      if (duplicateFields.includes('email')) {
        return res.status(409).json({
          message: 'Email already exists',
        });
      }

      if (duplicateFields.includes('username')) {
        return res.status(409).json({
          message: 'This username is already taken.',
        });
      }
    }

    next(error);
  }
};

/**
 * POST /api/auth/login
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: 'Email and password are required.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    const user = await User.findOne({
      email: normalizedEmail,
    }).select('+password');

    if (!user || !(await user.matchPassword(String(password)))) {
      return res.status(401).json({
        message: 'Invalid email or password.',
      });
    }

    const token = generateToken(user);

    res.json({
      token,
      user: sanitizeUser(user, req.headers['x-client-date']),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/auth/me
 */
const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        message: 'User not found.',
      });
    }

    res.json({
      user: sanitizeUser(user, req.headers['x-client-date']),
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  registerUser,
  login,
  getMe,
  sanitizeUser,
};
