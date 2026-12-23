const express = require('express');
const {
  requestRegistrationOtp,
  resendRegistrationOtp,
  verifyRegistrationOtp,
  login,
  getMe,
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/register', requestRegistrationOtp);
router.post('/register/resend', resendRegistrationOtp);
router.post('/register/verify', verifyRegistrationOtp);
router.post('/login', login);
router.get('/me', protect, getMe);

module.exports = router;
