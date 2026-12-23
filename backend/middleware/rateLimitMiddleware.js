/**
 * Lightweight, zero-dependency rate limiter middleware with automatic expired-bucket cleanup.
 * Sets standard RateLimit-* and Retry-After headers and uses .unref() on cleanup timers.
 */
function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  max = 100,
  message = 'Too many requests. Please try again later.',
  keyGenerator = (req) => req.ip || req.socket?.remoteAddress || 'unknown',
  skipSuccessfulRequests = false,
} = {}) {
  const hits = new Map();

  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (entry.resetAt <= now) {
        hits.delete(key);
      }
    }
  }, Math.min(windowMs, 60 * 1000));
  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }

  return function rateLimitMiddleware(req, res, next) {
    const key = String(keyGenerator(req));
    const now = Date.now();
    let entry = hits.get(key);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }

    entry.count += 1;

    const remaining = Math.max(0, max - entry.count);
    const resetSeconds = Math.ceil((entry.resetAt - now) / 1000);

    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(resetSeconds));

    if (entry.count > max) {
      res.setHeader('Retry-After', String(Math.max(1, resetSeconds)));
      return res.status(429).json({
        message,
        retryAfterSeconds: Math.max(1, resetSeconds),
      });
    }

    if (skipSuccessfulRequests) {
      res.on('finish', () => {
        if (res.statusCode < 400 && entry.count > 0) {
          entry.count -= 1;
        }
      });
    }

    next();
  };
}

const apiLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: 'Too many API requests from this IP. Please slow down.',
});

const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 8,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : 'anon';
    return `login:${ip}:${email}`;
  },
  message: 'Too many failed login attempts. Please try again in 15 minutes.',
});

const registerOtpLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  keyGenerator: (req) => `reg:${req.ip || req.socket?.remoteAddress || 'unknown'}`,
  message: 'Too many registration or OTP requests. Please try again later.',
});

const sensitiveActionLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyGenerator: (req) => `sens:${req.user?._id || req.ip || 'unknown'}`,
  message: 'Too many sensitive account requests. Please wait before trying again.',
});

module.exports = {
  createRateLimiter,
  apiLimiter,
  loginLimiter,
  registerOtpLimiter,
  sensitiveActionLimiter,
};
