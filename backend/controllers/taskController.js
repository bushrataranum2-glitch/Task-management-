const Task = require('../models/Task');
const User = require('../models/User');
const { processTaskCompletionGamification } = require('../utils/gamificationEngine');
const {
  resolveCalendarDateKey,
  addDaysToDateKey,
  addMonthsToDateKey,
} = require('../utils/streakCalculator');
const { sanitizeUser } = require('./authController');

const VALID_CATEGORIES = ['Study', 'Work', 'Personal', 'Health', 'Projects'];
const VALID_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];
const VALID_STATUSES = ['To Do', 'In Progress', 'Completed'];
const VALID_RECURRENCE = ['none', 'daily', 'weekly', 'monthly'];

const LEGACY_CATEGORY_MAP = {
  College: 'Study',
  Internship: 'Work',
  Project: 'Projects',
  Personal: 'Personal',
};

function mapCategory(cat) {
  if (VALID_CATEGORIES.includes(cat)) return cat;
  if (LEGACY_CATEGORY_MAP[cat]) return LEGACY_CATEGORY_MAP[cat];
  return 'Personal';
}

function normalizeSubtasks(subtasks) {
  if (!Array.isArray(subtasks)) return [];
  return subtasks
    .filter((s) => s && typeof s.title === 'string' && s.title.trim())
    .map((s) => ({
      title: s.title.trim().slice(0, 120),
      completed: Boolean(s.completed),
    }));
}

async function createNextRecurringOccurrence(task) {
  if (!task.recurrence || task.recurrence.frequency === 'none' || task.recurrence.nextOccurrenceCreated) {
    return null;
  }

  const interval = Math.max(1, Number(task.recurrence.interval) || 1);
  const freq = task.recurrence.frequency;

  const shiftDate = (dateStr) => {
    if (!dateStr) return '';
    if (freq === 'daily') return addDaysToDateKey(dateStr, interval);
    if (freq === 'weekly') return addDaysToDateKey(dateStr, interval * 7);
    if (freq === 'monthly') return addMonthsToDateKey(dateStr, interval);
    return dateStr;
  };

  const baseDue = task.dueDate || resolveCalendarDateKey();
  const nextDue = shiftDate(baseDue);
  const nextStart = task.startDate ? shiftDate(task.startDate) : '';

  const nextTask = await Task.create({
    user: task.user,
    title: task.title,
    description: task.description,
    category: task.category,
    priority: task.priority,
    status: 'To Do',
    startDate: nextStart,
    dueDate: nextDue,
    progress: 0,
    subtasks: task.subtasks.map((s) => ({ title: s.title, completed: false })),
    recurrence: {
      frequency: freq,
      interval,
      nextOccurrenceCreated: false,
    },
  });

  task.recurrence.nextOccurrenceCreated = true;
  await task.save();
  return nextTask;
}

/**
 * GET /api/tasks
 */
const getTasks = async (req, res, next) => {
  try {
    const {
      search,
      category,
      priority,
      status,
      sortBy = 'createdAt',
      order = 'desc',
      view,
      date,
    } = req.query;

    const query = { user: req.user._id };

    if (category && category !== 'All') {
      query.category = category;
    }
    if (priority && priority !== 'All') {
      query.priority = priority;
    }
    if (status && status !== 'All') {
      query.status = status;
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ title: regex }, { description: regex }];
    }

    const baseDate = resolveCalendarDateKey(date || req.headers['x-client-date']);
    if (view === 'daily') {
      query.dueDate = baseDate;
    } else if (view === 'weekly') {
      const endWeek = addDaysToDateKey(baseDate, 6);
      query.dueDate = { $gte: baseDate, $lte: endWeek };
    } else if (view === 'monthly') {
      const monthPrefix = baseDate.slice(0, 7);
      query.dueDate = { $regex: `^${monthPrefix}` };
    }

    const sortDir = order === 'asc' ? 1 : -1;
    let sortObj = { createdAt: sortDir };
    if (sortBy === 'dueDate') {
      sortObj = { dueDate: sortDir, createdAt: -1 };
    } else if (sortBy === 'priority') {
      // Handled after fetch for semantic priority order
      sortObj = { createdAt: -1 };
    }

    let tasks = await Task.find(query).sort(sortObj);

    if (sortBy === 'priority') {
      const weights = { Urgent: 4, High: 3, Medium: 2, Low: 1 };
      tasks = tasks.sort((a, b) =>
        sortDir === -1
          ? (weights[b.priority] || 0) - (weights[a.priority] || 0)
          : (weights[a.priority] || 0) - (weights[b.priority] || 0)
      );
    }

    res.json({ tasks });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/tasks
 */
const createTask = async (req, res, next) => {
  try {
    const {
      title,
      description = '',
      category = 'Personal',
      priority = 'Medium',
      status = 'To Do',
      startDate = '',
      dueDate = '',
      progress = 0,
      subtasks = [],
      recurrence = { frequency: 'none', interval: 1 },
    } = req.body;

    if (!title || !String(title).trim()) {
      return res.status(400).json({ message: 'Task title is required.' });
    }

    const cleanStatus = VALID_STATUSES.includes(status) ? status : 'To Do';
    const cleanPriority = VALID_PRIORITIES.includes(priority) ? priority : 'Medium';
    const cleanCategory = mapCategory(category);
    const cleanProgress =
      cleanStatus === 'Completed' ? 100 : Math.min(100, Math.max(0, Number(progress) || 0));

    const freq =
      recurrence && VALID_RECURRENCE.includes(recurrence.frequency)
        ? recurrence.frequency
        : 'none';

    const task = await Task.create({
      user: req.user._id,
      title: String(title).trim(),
      description: String(description || '').trim(),
      category: cleanCategory,
      priority: cleanPriority,
      status: cleanStatus,
      startDate: String(startDate || ''),
      dueDate: String(dueDate || ''),
      progress: cleanProgress,
      subtasks: normalizeSubtasks(subtasks),
      recurrence: {
        frequency: freq,
        interval: Math.max(1, Number(recurrence?.interval) || 1),
        nextOccurrenceCreated: false,
      },
    });

    let gamification = null;
    let nextRecurringTask = null;
    let updatedUser = await User.findById(req.user._id);

    if (task.status === 'Completed') {
      gamification = await processTaskCompletionGamification(
        updatedUser,
        task,
        req.headers['x-client-date']
      );
      nextRecurringTask = await createNextRecurringOccurrence(task);
      updatedUser = await User.findById(req.user._id);
    }

    res.status(201).json({
      task,
      nextRecurringTask,
      gamification,
      user: sanitizeUser(updatedUser, req.headers['x-client-date']),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/tasks/:id
 */
const updateTask = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ message: 'Task not found.' });
    }
    if (task.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied. You do not own this task.' });
    }

    const {
      title,
      description,
      category,
      priority,
      status,
      startDate,
      dueDate,
      progress,
      subtasks,
      recurrence,
    } = req.body;

    if (title !== undefined) {
      if (!String(title).trim()) {
        return res.status(400).json({ message: 'Task title cannot be empty.' });
      }
      task.title = String(title).trim();
    }
    if (description !== undefined) task.description = String(description).trim();
    if (category !== undefined) task.category = mapCategory(category);
    if (priority !== undefined && VALID_PRIORITIES.includes(priority)) {
      task.priority = priority;
    }
    if (startDate !== undefined) task.startDate = String(startDate || '');
    if (dueDate !== undefined) task.dueDate = String(dueDate || '');

    if (subtasks !== undefined) {
      task.subtasks = normalizeSubtasks(subtasks);
    }

    if (recurrence !== undefined && typeof recurrence === 'object') {
      const freq = VALID_RECURRENCE.includes(recurrence.frequency)
        ? recurrence.frequency
        : task.recurrence.frequency;
      task.recurrence.frequency = freq;
      task.recurrence.interval = Math.max(1, Number(recurrence.interval) || 1);
    }

    if (status !== undefined && VALID_STATUSES.includes(status)) {
      task.status = status;
    }

    if (task.status === 'Completed') {
      task.progress = 100;
    } else if (progress !== undefined) {
      task.progress = Math.min(100, Math.max(0, Number(progress) || 0));
    } else if (subtasks !== undefined && task.subtasks.length > 0 && status === undefined) {
      const doneCount = task.subtasks.filter((s) => s.completed).length;
      task.progress = Math.round((doneCount / task.subtasks.length) * 100);
    }

    await task.save();

    let gamification = null;
    let nextRecurringTask = null;
    let updatedUser = await User.findById(req.user._id);

    if (task.status === 'Completed') {
      gamification = await processTaskCompletionGamification(
        updatedUser,
        task,
        req.headers['x-client-date']
      );
      nextRecurringTask = await createNextRecurringOccurrence(task);
      updatedUser = await User.findById(req.user._id);
    }

    res.json({
      task,
      nextRecurringTask,
      gamification,
      user: sanitizeUser(updatedUser, req.headers['x-client-date']),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/tasks/:id/toggle
 * Safely toggles Completed <-> To Do (or In Progress) without ever awarding duplicate XP.
 */
const toggleTaskCompletion = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ message: 'Task not found.' });
    }
    if (task.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied. You do not own this task.' });
    }

    const willComplete = task.status !== 'Completed';
    if (willComplete) {
      task.status = 'Completed';
      task.progress = 100;
    } else {
      task.status = 'To Do';
      if (task.progress === 100) {
        task.progress = task.subtasks.length
          ? Math.round(
              (task.subtasks.filter((s) => s.completed).length / task.subtasks.length) * 100
            )
          : 0;
      }
    }

    await task.save();

    let gamification = null;
    let nextRecurringTask = null;
    let updatedUser = await User.findById(req.user._id);

    if (willComplete) {
      gamification = await processTaskCompletionGamification(
        updatedUser,
        task,
        req.headers['x-client-date']
      );
      nextRecurringTask = await createNextRecurringOccurrence(task);
      updatedUser = await User.findById(req.user._id);
    }

    res.json({
      task,
      nextRecurringTask,
      gamification,
      user: sanitizeUser(updatedUser, req.headers['x-client-date']),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/tasks/:id
 */
const deleteTask = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ message: 'Task not found.' });
    }
    if (task.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied. You do not own this task.' });
    }

    await task.deleteOne();
    res.json({ message: 'Task deleted successfully.', id: req.params.id });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/tasks (Clear all user's tasks, preserving Settings feature)
 */
const clearAllTasks = async (req, res, next) => {
  try {
    const result = await Task.deleteMany({ user: req.user._id });
    res.json({
      message: 'All your tasks have been deleted.',
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/tasks/migrate
 * One-time migration of existing Local Storage tasks into MongoDB (also usable for JSON import).
 */
const migrateLocalTasks = async (req, res, next) => {
  try {
    const { tasks: incomingTasks = [], isImport = false } = req.body;
    const user = await User.findById(req.user._id);

    if (!Array.isArray(incomingTasks)) {
      return res.status(400).json({ message: 'Tasks payload must be an array.' });
    }

    if (!isImport && user.migratedLocalTasks) {
      return res.json({
        message: 'Local storage tasks were already migrated.',
        importedCount: 0,
        user: sanitizeUser(user, req.headers['x-client-date']),
      });
    }

    const docs = [];
    for (const raw of incomingTasks) {
      if (!raw || !raw.title || !String(raw.title).trim()) continue;
      const status = VALID_STATUSES.includes(raw.status) ? raw.status : 'To Do';
      const priority = VALID_PRIORITIES.includes(raw.priority) ? raw.priority : 'Medium';
      const category = mapCategory(raw.category);

      docs.push({
        user: req.user._id,
        title: String(raw.title).trim().slice(0, 150),
        description: String(raw.description || '').trim().slice(0, 2000),
        category,
        priority,
        status,
        startDate: String(raw.startDate || ''),
        dueDate: String(raw.dueDate || ''),
        progress:
          status === 'Completed' ? 100 : Math.min(100, Math.max(0, Number(raw.progress) || 0)),
        subtasks: normalizeSubtasks(raw.subtasks),
        xpAwarded: status === 'Completed', // Prevent retroactive XP farming on bulk import
      });
    }

    const inserted = docs.length > 0 ? await Task.insertMany(docs) : [];

    if (!isImport) {
      user.migratedLocalTasks = true;
      await user.save();
    }

    res.status(201).json({
      message: `Successfully imported ${inserted.length} task(s) into MongoDB.`,
      importedCount: inserted.length,
      tasks: inserted,
      user: sanitizeUser(user, req.headers['x-client-date']),
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getTasks,
  createTask,
  updateTask,
  toggleTaskCompletion,
  deleteTask,
  clearAllTasks,
  migrateLocalTasks,
};
