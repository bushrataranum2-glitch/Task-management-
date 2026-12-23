const express = require('express');
const { getChallenges } = require('../controllers/challengeController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);
router.get('/', getChallenges);

module.exports = router;
