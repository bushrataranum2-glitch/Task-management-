const jwt = require('jsonwebtoken');
const User = require('../models/User');

const MIN_SECRET_LENGTH = 32;

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET must be configured in environment variables with at least ${MIN_SECRET_LENGTH} characters.`
    );
  }
  return secret;
};

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Not authorized. Missing authentication token.' });
    }

    const token = authHeader.split(' ')[1];
    if (!token || token.length > 2048) {
      return res.status(401).json({ message: 'Not authorized. Invalid authentication token.' });
    }

    const decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ['HS256'],
    });

    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return res.status(401).json({ message: 'Not authorized. User account no longer exists.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'Account is deactivated. Contact an administrator.' });
    }

    const tokenVersion = decoded.tokenVersion === undefined ? 0 : decoded.tokenVersion;
    if (!Number.isInteger(tokenVersion) || tokenVersion !== user.tokenVersion) {
      return res.status(401).json({
        message: 'Session expired due to account security changes. Please sign in again.',
      });
    }

    if (user.passwordChangedAt && decoded.iat) {
      const changedTimestamp = Math.floor(user.passwordChangedAt.getTime() / 1000);
      if (decoded.iat < changedTimestamp) {
        return res.status(401).json({
          message: 'Session expired due to password change. Please sign in again.',
        });
      }
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Not authorized. Invalid or expired token.' });
  }
};

const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Forbidden. Administrator privileges required.' });
  }
  next();
};

module.exports = { protect, requireAdmin, getJwtSecret };
