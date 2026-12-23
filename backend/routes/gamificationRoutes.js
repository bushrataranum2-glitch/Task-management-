const express = require('express');
const {
  getDashboardData,
  getAchievements,
  getXPTransactions,
  getRewards,
  unlockReward,
  equipReward,
  getLeaderboard,
} = require('../controllers/gamificationController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/dashboard', getDashboardData);
router.get('/achievements', getAchievements);
router.get('/transactions', getXPTransactions);
router.get('/rewards', getRewards);
router.post('/rewards/:rewardId/unlock', unlockReward);
router.post('/rewards/:rewardId/equip', equipReward);
router.get('/leaderboard', getLeaderboard);

module.exports = router;
