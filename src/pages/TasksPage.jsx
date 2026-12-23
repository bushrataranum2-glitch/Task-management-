import React, { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Check,
  Pencil,
  Trash2,
  Calendar,
  Repeat,
  ListChecks,
  AlertCircle,
  Sparkles,
  LayoutGrid,
  List,
} from 'lucide-react';
import api from '../api/axios';
import Layout from '../components/Layout';
import TaskModal from '../components/TaskModal';
import ConfirmDialog from '../components/ConfirmDialog';
import MigrationBanner from '../components/MigrationBanner';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatReadableDate, getLocalDateKey, isOverdue } from '../utils/dateUtils';

const PRIORITY_STYLES = {
  Low: 'text-slate-500 dark:text-slate-400',
  Medium: 'text-sky-700 dark:text-sky-300',
  High: 'text-amber-700 dark:text-amber-300',
  Urgent: 'text-rose-700 dark:text-rose-300',
};

const STATUS_STYLES = {
  'To Do': 'text-slate-500 dark:text-slate-400',
  'In Progress': 'text-taskflow-primary',
  Completed: 'text-emerald-700 dark:text-emerald-300',
};

const BOARD_COLUMNS = ['To Do', 'In Progress', 'Completed'];

export default function TasksPage() {
  const { updateUserState } = useAuth();
  const { showSuccess, showError, celebrateGamification } = useToast();

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [viewMode, setViewMode] = useState('all'); // all | daily | weekly | monthly
  const [taskView, setTaskView] = useState('list'); // list | board
  const [sortOption, setSortOption] = useState('createdAt:desc');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const [sortBy, order] = sortOption.split(':');
      const params = {
        sortBy,
        order,
        date: getLocalDateKey(),
      };
      if (search.trim()) params.search = search.trim();
      if (categoryFilter !== 'All') params.category = categoryFilter;
      if (priorityFilter !== 'All') params.priority = priorityFilter;
      if (statusFilter !== 'All') params.status = statusFilter;
      if (viewMode !== 'all') params.view = viewMode;

      const { data } = await api.get('/tasks', { params });
      setTasks(data.tasks || []);
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to load tasks.');
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, priorityFilter, statusFilter, viewMode, sortOption, showError]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadTasks();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadTasks]);

  const handleSaveTask = async (payload) => {
    if (editingTask) {
      const { data } = await api.put(`/tasks/${editingTask._id}`, payload);
      if (data.user) updateUserState(data.user);
      if (data.gamification) celebrateGamification(data.gamification);
      else showSuccess('Task updated!');
    } else {
      const { data } = await api.post('/tasks', payload);
      if (data.user) updateUserState(data.user);
      if (data.gamification) celebrateGamification(data.gamification);
      else showSuccess('Task created!');
    }
    setEditingTask(null);
    await loadTasks();
  };

  const handleToggleComplete = async (task) => {
    try {
      const { data } = await api.patch(`/tasks/${task._id}/toggle`);
      if (data.user) updateUserState(data.user);
      if (data.gamification) celebrateGamification(data.gamification);
      if (data.nextRecurringTask) {
        showSuccess('Next recurring task occurrence scheduled automatically!');
      }
      await loadTasks();
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to toggle task status.');
    }
  };

  const handleToggleSubtask = async (task, subtaskIdx) => {
    const nextSubtasks = task.subtasks.map((st, idx) =>
      idx === subtaskIdx ? { ...st, completed: !st.completed } : st
    );
    try {
      const { data } = await api.put(`/tasks/${task._id}`, { subtasks: nextSubtasks });
      if (data.user) updateUserState(data.user);
      setTasks((prev) => prev.map((t) => (t._id === task._id ? data.task : t)));
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to update subtask.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/tasks/${deleteTarget._id}`);
      showSuccess('Task deleted.');
      setDeleteTarget(null);
      await loadTasks();
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to delete task.');
    }
  };

  return (
    <Layout
      title="Tasks"
      subtitle="Keep the next few steps visible. Sort, filter, or switch to board view."
      actions={
        <button
          type="button"
          onClick={() => {
            setEditingTask(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg btn-accent px-3.5 py-2 text-sm font-medium text-white transition"
        >
          <Plus className="w-4 h-4" />
          Add Task
        </button>
      }
    >
      <MigrationBanner onMigrated={loadTasks} />

      {/* View Switcher (All / Daily / Weekly / Monthly) */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex border-b border-slate-200 dark:border-slate-800">
          {[
            { id: 'all', label: 'All Tasks' },
            { id: 'daily', label: 'Daily' },
            { id: 'weekly', label: 'Weekly' },
            { id: 'monthly', label: 'Monthly' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id)}
              className={`-mb-px border-b-2 px-3 py-2 text-xs sm:text-sm font-medium transition ${
                viewMode === tab.id
                  ? 'border-taskflow-primary text-slate-900 dark:text-white'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-1">
            {[
              { id: 'list', label: 'List', Icon: List },
              { id: 'board', label: 'Board', Icon: LayoutGrid },
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTaskView(id)}
                aria-pressed={taskView === id}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  taskView === id
                    ? 'bg-slate-200/70 dark:bg-slate-700/70 text-slate-900 dark:text-white'
                    : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>
          <span className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
            {tasks.length} task{tasks.length === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {/* Search, Filter & Sort Bar */}
      <div className="mb-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div className="relative lg:col-span-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-9 pr-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by category"
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="All">All Categories</option>
          <option value="Study">Study</option>
          <option value="Work">Work</option>
          <option value="Personal">Personal</option>
          <option value="Health">Health</option>
          <option value="Projects">Projects</option>
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          aria-label="Filter by priority"
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="All">All Priorities</option>
          <option value="Urgent">Urgent</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="All">All Statuses</option>
          <option value="To Do">To Do</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
        </select>

        <select
          value={sortOption}
          onChange={(e) => setSortOption(e.target.value)}
          aria-label="Sort tasks"
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="createdAt:desc">Newest First</option>
          <option value="createdAt:asc">Oldest First</option>
          <option value="dueDate:asc">Deadline (Soonest)</option>
          <option value="dueDate:desc">Deadline (Latest)</option>
          <option value="priority:desc">Priority (High → Low)</option>
        </select>
      </div>

      {/* Task List */}
      {loading ? (
        <div className="divide-y border-y border-slate-200 dark:border-slate-800">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-16 animate-pulse bg-slate-100/70 dark:bg-slate-800/40"
            />
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <div className="border-y border-slate-200 py-12 text-center dark:border-slate-800">
          <Sparkles className="mx-auto mb-3 h-5 w-5 text-taskflow-primary" />
          <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">No tasks match these filters</h3>
          <p className="mx-auto mt-1 max-w-sm text-[13px] text-slate-500 dark:text-slate-400">
            Create a new task or adjust your search/filter settings to see tasks here.
          </p>
        </div>
      ) : taskView === 'board' ? (
        <div className="flex gap-4 overflow-x-auto pb-3">
          {BOARD_COLUMNS.map((status) => {
            const columnTasks = tasks.filter((task) => task.status === status);
            return (
              <section key={status} className="min-w-[260px] flex-1">
                <div className="mb-3 flex items-center justify-between px-1">
                  <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {status}
                    <span className="ml-2 text-xs font-medium text-slate-400">
                      {columnTasks.length}
                    </span>
                  </h2>
                  <span
                    className={`h-2 w-2 rounded-full ${
                      status === 'Completed'
                        ? 'bg-emerald-500'
                        : status === 'In Progress'
                        ? 'bg-amber-500'
                        : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                    aria-hidden="true"
                  />
                </div>
                <div className="min-h-36 space-y-2 rounded-xl bg-slate-100/70 dark:bg-slate-900/50 p-2">
                  {columnTasks.length === 0 ? (
                    <p className="px-2 py-4 text-center text-xs text-slate-400">
                      Nothing here yet
                    </p>
                  ) : (
                    columnTasks.map((task) => (
                      <article
                        key={task._id}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-taskflow-surfaceDark p-3 shadow-sm"
                      >
                        <div className="flex items-start gap-2.5">
                          <button
                            type="button"
                            onClick={() => handleToggleComplete(task)}
                            className={`mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border transition-colors ${
                              task.status === 'Completed'
                                ? 'border-emerald-600 bg-emerald-600 text-white'
                                : 'border-slate-300 dark:border-slate-600 hover:border-emerald-600'
                            }`}
                            aria-label={
                              task.status === 'Completed'
                                ? 'Mark task incomplete'
                                : 'Mark task complete'
                            }
                          >
                            {task.status === 'Completed' && <Check className="h-3 w-3" />}
                          </button>
                          <div className="min-w-0 flex-1">
                            <h3
                              className={`text-sm font-medium leading-5 ${
                                task.status === 'Completed'
                                  ? 'line-through text-slate-400'
                                  : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {task.title}
                            </h3>
                            {task.description && (
                              <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                                {task.description}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTask(task);
                              setModalOpen(true);
                            }}
                            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                            aria-label={`Edit ${task.title}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-1 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                            {task.category}
                          </span>
                          <span className={`rounded-md px-2 py-1 text-[10px] font-medium ${PRIORITY_STYLES[task.priority]}`}>
                            {task.priority}
                          </span>
                          {task.dueDate && (
                            <span className="ml-auto inline-flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                              <Calendar className="h-3 w-3" />
                              {formatReadableDate(task.dueDate)}
                            </span>
                          )}
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="divide-y border-y border-slate-200 dark:border-slate-800">
          {tasks.map((task) => {
            const overdue = isOverdue(task);
            const completedSubtasks = (task.subtasks || []).filter((s) => s.completed).length;

            return (
              <article
                key={task._id}
                className={`py-4 first:pt-0 last:pb-0 ${
                  overdue ? 'border-l-2 border-rose-500 pl-3' : ''
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => handleToggleComplete(task)}
                      className={`mt-0.5 w-[18px] h-[18px] rounded-full flex items-center justify-center border transition shrink-0 ${
                        task.status === 'Completed'
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : 'border-slate-300 dark:border-slate-600 hover:border-emerald-600'
                      }`}
                      aria-label={
                        task.status === 'Completed' ? 'Mark task incomplete' : 'Mark task complete'
                      }
                    >
                      {task.status === 'Completed' && <Check className="w-3 h-3" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3
                          className={`text-[15px] leading-5 font-semibold ${
                            task.status === 'Completed'
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {task.title}
                        </h3>
                        {overdue && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-700 dark:text-rose-300">
                            <AlertCircle className="w-3 h-3" /> Overdue
                          </span>
                        )}
                        {task.recurrence?.frequency && task.recurrence.frequency !== 'none' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            <Repeat className="w-3 h-3" /> {task.recurrence.frequency}
                          </span>
                        )}
                      </div>

                      {task.description && (
                        <p className="mt-1 text-[13px] leading-5 text-slate-600 dark:text-slate-300">
                          {task.description}
                        </p>
                      )}

                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-medium">
                        <span className="text-slate-500 dark:text-slate-400">
                          {task.category}
                        </span>
                        <span className={PRIORITY_STYLES[task.priority]}>
                          {task.priority}
                        </span>
                        <span className={STATUS_STYLES[task.status]}>
                          {task.status}
                        </span>
                        {task.dueDate && (
                          <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                            <Calendar className="w-3 h-3" />
                            Due {formatReadableDate(task.dueDate)}
                          </span>
                        )}
                        {task.xpAwarded && (
                          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                            +{task.xpEarned} XP Claimed
                          </span>
                        )}
                      </div>

                      {/* Subtasks interactive list */}
                      {task.subtasks?.length > 0 && (
                        <div className="mt-3 pt-2">
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                            <ListChecks className="w-3.5 h-3.5 text-emerald-500" />
                            Checklist ({completedSubtasks}/{task.subtasks.length})
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {task.subtasks.map((st, idx) => (
                              <label
                                key={st._id || idx}
                                className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={st.completed}
                                  onChange={() => handleToggleSubtask(task, idx)}
                                  className="rounded accent-emerald-600"
                                />
                                <span className={st.completed ? 'line-through text-slate-400' : ''}>
                                  {st.title}
                                </span>
                              </label>
                            ))}
                          </div>
                        </div>
                      )}

                      {task.progress > 0 && (
                        <div className="mt-3">
                          <div className="flex justify-between text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                            <span>Progress</span>
                            <span>{task.progress}%</span>
                          </div>
                          <div className="h-1 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                              style={{ width: `${task.progress}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTask(task);
                        setModalOpen(true);
                      }}
                      className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-white transition"
                      aria-label={`Edit ${task.title}`}
                      title="Edit task"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(task)}
                      className="rounded-md p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/30 dark:hover:text-rose-300 transition"
                      aria-label={`Delete ${task.title}`}
                      title="Delete task"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <TaskModal
        open={modalOpen}
        initialTask={editingTask}
        onClose={() => {
          setModalOpen(false);
          setEditingTask(null);
        }}
        onSave={handleSaveTask}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Task?"
        message={`Are you sure you want to permanently delete "${deleteTarget?.title}"?`}
        confirmText="Delete Task"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </Layout>
  );
}
