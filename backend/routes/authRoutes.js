const express = require('express');
const crypto = require('crypto');
const {
  requestRegistrationOtp,
  resendRegistrationOtp,
  verifyRegistrationOtp,
  login,
  getMe,
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

const logRegistrationRouteEntry = (req, res, next) => {
  const id = crypto.randomUUID();
  req.registrationDiagnostics = { id, startedAt: Date.now() };
  console.log('[Auth registration]', {
    requestId: id,
    elapsedMs: 0,
    event: 'route-entry',
  });
  next();
};

router.post('/register', logRegistrationRouteEntry, requestRegistrationOtp);
router.post('/register/resend', resendRegistrationOtp);
router.post('/register/verify', verifyRegistrationOtp);
router.post('/login', login);
router.get('/me', protect, getMe);

module.exports = router;
