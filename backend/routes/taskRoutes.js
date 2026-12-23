const express = require('express');
const {
  getTasks,
  createTask,
  updateTask,
  toggleTaskCompletion,
  deleteTask,
  clearAllTasks,
  migrateLocalTasks,
} = require('../controllers/taskController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.post('/migrate', migrateLocalTasks);
router.route('/').get(getTasks).post(createTask).delete(clearAllTasks);
router.route('/:id').put(updateTask).delete(deleteTask);
router.patch('/:id/toggle', toggleTaskCompletion);

module.exports = router;
