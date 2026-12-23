
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const RegistrationOtp = require('../models/RegistrationOtp');
const { getJwtSecret } = require('../middleware/authMiddleware');
const { getLevelInfo } = require('../utils/xpCalculator');
const { getEffectiveStreak, resolveCalendarDateKey } = require('../utils/streakCalculator');
const emailService = require('../services/emailService');

const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_DELAY_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const COMMON_DOMAIN_TYPOS = {
  'gmail.comm': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmial.com': 'gmail.com',
  'yahooo.com': 'yahoo.com',
  'yaho.com': 'yahoo.com',
  'outlok.com': 'outlook.com',
  'hotmial.com': 'hotmail.com',
};

function logRegistrationEvent(req, event, details = {}) {
  const diagnostics = req.registrationDiagnostics;
  console.log('[Auth registration]', {
    requestId: diagnostics?.id || 'unknown',
    elapsedMs: diagnostics ? Date.now() - diagnostics.startedAt : undefined,
    event,
    ...details,
  });
}

function logRegistrationError(req, stage, error) {
  const diagnostics = req.registrationDiagnostics;
  const errorName =
    typeof error?.name === 'string' && /^[A-Za-z0-9_]+$/.test(error.name)
      ? error.name
      : 'Error';
  const errorCode =
    (typeof error?.code === 'string' && /^[A-Za-z0-9_-]{1,32}$/.test(error.code)) ||
    Number.isInteger(error?.code)
      ? error.code
      : undefined;

  console.error('[Auth registration] Operation failed', {
    requestId: diagnostics?.id || 'unknown',
    elapsedMs: diagnostics ? Date.now() - diagnostics.startedAt : undefined,
    stage,
    errorName,
    errorCode,
    smtpResponseCode: Number.isInteger(error?.responseCode)
      ? error.responseCode
      : undefined,
  });
}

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
const requestRegistrationOtp = async (req, res, next) => {
  try {
    logRegistrationEvent(req, 'controller-start');
    const { username, email } = req.body;

    if (!username || !email) {
      return res.status(400).json({
        message: 'Username and email are required.',
      });
    }

    const trimmedUsername = String(username).trim();
    const normalizedEmail = String(email).trim().toLowerCase();

    if (trimmedUsername.length < 3 || trimmedUsername.length > 30) {
      return res.status(400).json({
        message:
          trimmedUsername.length < 3
            ? 'Username must be at least 3 characters.'
            : 'Username cannot exceed 30 characters.',
      });
    }

    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      return res.status(400).json({
        message: 'Please enter a valid email address.',
      });
    }

    const domain = normalizedEmail.split('@')[1];
    const suggestedDomain = COMMON_DOMAIN_TYPOS[domain];

    if (suggestedDomain) {
      return res.status(400).json({
        message: `This email domain may be misspelled. Did you mean ${normalizedEmail.split('@')[0]}@${suggestedDomain}?`,
      });
    }

    logRegistrationEvent(req, 'email-check-start');
    const existingEmail = await User.findOne({
      email: normalizedEmail,
    });
    logRegistrationEvent(req, 'email-check-complete', {
      found: Boolean(existingEmail),
    });

    if (existingEmail) {
      return res.status(409).json({
        message: 'Email already exists',
      });
    }

    logRegistrationEvent(req, 'username-check-start');
    const existingUsername = await User.findOne({
      username: trimmedUsername,
    });
    logRegistrationEvent(req, 'username-check-complete', {
      found: Boolean(existingUsername),
    });

    if (existingUsername) {
      return res.status(409).json({
        message: 'This username is already taken.',
      });
    }

    const now = new Date();

    logRegistrationEvent(req, 'existing-otp-check-start');
    const existingChallenge = await RegistrationOtp.findOne({
      email: normalizedEmail,
    });
    logRegistrationEvent(req, 'existing-otp-check-complete', {
      found: Boolean(existingChallenge),
    });

    if (
      existingChallenge &&
      now - existingChallenge.lastSentAt < RESEND_DELAY_MS
    ) {
      const retryAfterSeconds = Math.ceil(
        (RESEND_DELAY_MS - (now - existingChallenge.lastSentAt)) / 1000
      );

      return res.status(429).json({
        message: `Please wait ${retryAfterSeconds} seconds before requesting another code.`,
        retryAfterSeconds,
      });
    }

    const challengeId = crypto.randomBytes(32).toString('hex');
    const otp = crypto.randomInt(100000, 1000000).toString();

    logRegistrationEvent(req, 'otp-upsert-start');
    const challenge = await RegistrationOtp.findOneAndUpdate(
      { email: normalizedEmail },
      {
        $set: {
          challengeHash: hashChallengeId(challengeId),
          username: trimmedUsername,
          otpHash: hashOtp(otp),
          expiresAt: new Date(now.getTime() + OTP_TTL_MS),
          attempts: 0,
          lastSentAt: now,
        },
        $setOnInsert: {
          email: normalizedEmail,
        },
      },
      {
        returnDocument: 'after',
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );
    logRegistrationEvent(req, 'otp-upsert-complete');

    try {
      logRegistrationEvent(req, 'email-delivery-start');
      await emailService.sendVerificationEmail(
        normalizedEmail,
        otp,
        req.registrationDiagnostics?.id
      );
      logRegistrationEvent(req, 'email-delivery-succeeded');
    } catch (error) {
      logRegistrationEvent(req, 'email-delivery-failed');
      logRegistrationError(req, 'email-delivery', error);
      await RegistrationOtp.deleteOne({
        _id: challenge._id,
      });

      return res.status(502).json({
        message:
          'Unable to send the verification email. Check the email address and try again.',
      });
    }

    return res.status(202).json({
      message: 'Verification code sent.',
      challengeId,
      resendAfterSeconds: RESEND_DELAY_MS / 1000,
    });
  } catch (error) {
    logRegistrationError(req, 'request-registration-otp', error);
    if (error.code === 11000 && error.keyPattern?.email) {
      return res.status(409).json({
        message: 'Email already exists',
      });
    }

    next(error);
  }
};

const resendRegistrationOtp = async (req, res, next) => {
  try {
    const { challengeId } = req.body;

    if (!challengeId) {
      return res.status(400).json({
        message: 'Registration challenge is required.',
      });
    }

    const challenge = await RegistrationOtp.findOne({
      challengeHash: hashChallengeId(String(challengeId)),
    });

    if (!challenge || challenge.expiresAt <= new Date()) {
      if (challenge) {
        await RegistrationOtp.deleteOne({
          _id: challenge._id,
        });
      }

      return res.status(410).json({
        message: 'Verification expired. Start registration again.',
      });
    }

    const now = new Date();
    const waitMs = RESEND_DELAY_MS - (now - challenge.lastSentAt);

    if (waitMs > 0) {
      const retryAfterSeconds = Math.ceil(waitMs / 1000);

      return res.status(429).json({
        message: `Please wait ${retryAfterSeconds} seconds before requesting another code.`,
        retryAfterSeconds,
      });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();

    const updatedChallenge = await RegistrationOtp.findOneAndUpdate(
      {
        _id: challenge._id,
        lastSentAt: challenge.lastSentAt,
        expiresAt: challenge.expiresAt,
      },
      {
        $set: {
          otpHash: hashOtp(otp),
          expiresAt: new Date(now.getTime() + OTP_TTL_MS),
          attempts: 0,
          lastSentAt: now,
        },
      },
      {
        returnDocument: 'after',
      }
    );

    if (!updatedChallenge) {
      return res.status(429).json({
        message: 'Please wait before requesting another code.',
      });
    }

    try {
      await emailService.sendVerificationEmail(
        challenge.email,
        otp,
        req.registrationDiagnostics?.id
      );
    } catch (error) {
      logRegistrationError(req, 'resend-email-delivery', error);
      await RegistrationOtp.deleteOne({
        _id: challenge._id,
      });

      return res.status(502).json({
        message: 'Unable to send the verification email. Start registration again.',
      });
    }

    return res.json({
      message: 'A new verification code was sent.',
      resendAfterSeconds: RESEND_DELAY_MS / 1000,
    });
  } catch (error) {
    logRegistrationError(req, 'resend-registration-otp', error);
    next(error);
  }
};

const verifyRegistrationOtp = async (req, res, next) => {
  try {
    const { challengeId, otp, password } = req.body;

    if (!challengeId || otp === undefined || !password) {
      return res.status(400).json({
        message:
          'Registration challenge, verification code, and password are required.',
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        message: 'Password must be at least 6 characters.',
      });
    }

    const challenge = await RegistrationOtp.findOne({
      challengeHash: hashChallengeId(String(challengeId)),
    });

    if (!challenge) {
      return res.status(410).json({
        message: 'Verification expired. Request a new code.',
      });
    }

    if (challenge.expiresAt <= new Date()) {
      await RegistrationOtp.deleteOne({
        _id: challenge._id,
      });

      return res.status(410).json({
        message: 'Verification code expired. Request a new code.',
      });
    }

    if (challenge.attempts >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({
        message: 'Too many incorrect attempts. Request a new code to continue.',
      });
    }

    const submittedOtp = String(otp);

    if (
      !/^\d{6}$/.test(submittedOtp) ||
      !safeHashEquals(hashOtp(submittedOtp), challenge.otpHash)
    ) {
      const updatedChallenge = await RegistrationOtp.findOneAndUpdate(
        {
          _id: challenge._id,
          attempts: challenge.attempts,
        },
        {
          $inc: {
            attempts: 1,
          },
        },
        {
          returnDocument: 'after',
        }
      );

      if (
        !updatedChallenge ||
        updatedChallenge.attempts >= MAX_OTP_ATTEMPTS
      ) {
        return res.status(429).json({
          message: 'Too many incorrect attempts. Request a new code to continue.',
        });
      }

      return res.status(400).json({
        message: 'Incorrect verification code.',
        attemptsRemaining: MAX_OTP_ATTEMPTS - updatedChallenge.attempts,
      });
    }

    const consumedChallenge = await RegistrationOtp.findOneAndDelete({
      _id: challenge._id,
      otpHash: challenge.otpHash,
      expiresAt: challenge.expiresAt,
      attempts: challenge.attempts,
    });

    if (!consumedChallenge) {
      return res.status(410).json({
        message: 'Verification expired. Request a new code.',
      });
    }

    const existingEmail = await User.findOne({
      email: challenge.email,
    });

    if (existingEmail) {
      return res.status(409).json({
        message: 'Email already exists',
      });
    }

    const existingUsername = await User.findOne({
      username: challenge.username,
    });

    if (existingUsername) {
      return res.status(409).json({
        message: 'This username is already taken.',
      });
    }

    let user;

    try {
      user = await User.create({
        username: challenge.username,
        email: challenge.email,
        password: String(password),
      });
    } catch (error) {
      logRegistrationError(req, 'create-user', error);
      if (error.code === 11000 && error.keyPattern?.email) {
        return res.status(409).json({
          message: 'Email already exists',
        });
      }

      if (error.code === 11000 && error.keyPattern?.username) {
        return res.status(409).json({
          message: 'This username is already taken.',
        });
      }

      throw error;
    }

    const token = generateToken(user);

    return res.status(201).json({
      token,
      user: sanitizeUser(user, req.headers['x-client-date']),
    });
  } catch (error) {
    logRegistrationError(req, 'verify-registration-otp', error);
    next(error);
  }
};

function hashChallengeId(challengeId) {
  return crypto.createHash('sha256').update(challengeId).digest('hex');
}

function hashOtp(otp) {
  return crypto
    .createHmac('sha256', getJwtSecret())
    .update(otp)
    .digest('hex');
}

function safeHashEquals(left, right) {
  const leftBuffer = Buffer.from(left, 'hex');
  const rightBuffer = Buffer.from(right, 'hex');

  return (
    leftBuffer.length === rightBuffer.length &&
    crypto.timingSafeEqual(leftBuffer, rightBuffer)
  );
}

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
  requestRegistrationOtp,
  resendRegistrationOtp,
  verifyRegistrationOtp,
  login,
  getMe,
  sanitizeUser,
};
