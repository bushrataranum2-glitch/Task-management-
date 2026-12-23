import React, { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, X, Repeat, ListChecks } from 'lucide-react';

const CATEGORIES = ['Study', 'Work', 'Personal', 'Health', 'Projects'];
const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];
const STATUSES = ['To Do', 'In Progress', 'Completed'];

export default function TaskModal({
  open,
  initialTask = null,
  defaultDueDate = '',
  onClose,
  onSave,
}) {
  const dialogRef = useRef(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Personal');
  const [priority, setPriority] = useState('Medium');
  const [status, setStatus] = useState('To Do');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [progress, setProgress] = useState(0);
  const [subtasks, setSubtasks] = useState([]);
  const [newSubtask, setNewSubtask] = useState('');
  const [recFrequency, setRecFrequency] = useState('none');
  const [recInterval, setRecInterval] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (initialTask) {
      setTitle(initialTask.title || '');
      setDescription(initialTask.description || '');
      setCategory(CATEGORIES.includes(initialTask.category) ? initialTask.category : 'Personal');
      setPriority(PRIORITIES.includes(initialTask.priority) ? initialTask.priority : 'Medium');
      setStatus(STATUSES.includes(initialTask.status) ? initialTask.status : 'To Do');
      setStartDate(initialTask.startDate || '');
      setDueDate(initialTask.dueDate || '');
      setProgress(Number(initialTask.progress) || 0);
      setSubtasks(Array.isArray(initialTask.subtasks) ? initialTask.subtasks.map((s) => ({ ...s })) : []);
      setRecFrequency(initialTask.recurrence?.frequency || 'none');
      setRecInterval(initialTask.recurrence?.interval || 1);
    } else {
      setTitle('');
      setDescription('');
      setCategory('Personal');
      setPriority('Medium');
      setStatus('To Do');
      setStartDate('');
      setDueDate(defaultDueDate || '');
      setProgress(0);
      setSubtasks([]);
      setRecFrequency('none');
      setRecInterval(1);
    }
    setNewSubtask('');
  }, [open, initialTask, defaultDueDate]);

  const handleAddSubtask = () => {
    const text = newSubtask.trim();
    if (!text) return;
    const next = [...subtasks, { title: text, completed: false }];
    setSubtasks(next);
    setNewSubtask('');
  };

  const handleToggleSubtask = (idx) => {
    const next = subtasks.map((s, i) => (i === idx ? { ...s, completed: !s.completed } : s));
    setSubtasks(next);
    if (next.length > 0 && status !== 'Completed') {
      const done = next.filter((s) => s.completed).length;
      setProgress(Math.round((done / next.length) * 100));
    }
  };

  const handleRemoveSubtask = (idx) => {
    setSubtasks(subtasks.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a task title.');
      return;
    }
    if (startDate && dueDate && startDate > dueDate) {
      setError('Start date cannot be after due date.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave({
        title: title.trim(),
        description: description.trim(),
        category,
        priority,
        status,
        startDate,
        dueDate,
        progress: status === 'Completed' ? 100 : Number(progress),
        subtasks,
        recurrence: {
          frequency: recFrequency,
          interval: Math.max(1, Number(recInterval) || 1),
        },
      });
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save task.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="task-modal-title"
      className="m-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-0 max-w-xl w-[calc(100%-2rem)] shadow-2xl"
    >
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
        <h2 id="task-modal-title" className="text-lg font-bold">
          {initialTask ? 'Edit Task' : 'Create New Task'}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-5 space-y-3.5 max-h-[80vh] overflow-y-auto">
        {error && (
          <div className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 px-4 py-2.5 text-sm text-red-700 dark:text-red-200">
            {error}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium mb-1">Task Title *</label>
          <input
            type="text"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Complete MERN API integration"
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Description</label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add context, notes, or deliverables..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500 resize-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-sm font-medium mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p} ({p === 'Low' ? 10 : p === 'Medium' ? 20 : p === 'High' ? 30 : 40} XP)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Status</label>
            <select
              value={status}
              onChange={(e) => {
                const next = e.target.value;
                setStatus(next);
                if (next === 'Completed') setProgress(100);
              }}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium mb-1">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Due Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Recurrence */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5 border border-slate-200 dark:border-slate-700/60">
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium mb-1">
              <Repeat className="w-4 h-4 text-taskflow-primary" />
              Recurring Schedule
            </label>
            <select
              value={recFrequency}
              onChange={(e) => setRecFrequency(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="none">Does not repeat</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
          {recFrequency !== 'none' && (
            <div>
              <label className="block text-sm font-medium mb-1">Repeat Every (interval)</label>
              <input
                type="number"
                min={1}
                max={30}
                value={recInterval}
                onChange={(e) => setRecInterval(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}
        </div>

        {/* Progress */}
        <div>
          <div className="flex justify-between text-sm font-medium mb-1">
            <span>Progress</span>
            <span className="text-taskflow-primary">{progress}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={progress}
            onChange={(e) => setProgress(Number(e.target.value))}
            className="w-full accent-taskflow-primary cursor-pointer"
          />
        </div>

        {/* Subtasks */}
        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5 border border-slate-200 dark:border-slate-700/60">
          <label className="flex items-center gap-1.5 text-sm font-medium mb-2">
            <ListChecks className="w-4 h-4 text-emerald-500" />
            Subtasks / Checklist ({subtasks.filter((s) => s.completed).length}/{subtasks.length})
          </label>
          <div className="flex gap-2 mb-2">
            <input
              type="text"
              value={newSubtask}
              onChange={(e) => setNewSubtask(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddSubtask();
                }
              }}
              placeholder="Add a checklist step..."
              className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="button"
              onClick={handleAddSubtask}
              className="inline-flex items-center gap-1 rounded-xl bg-slate-800 dark:bg-slate-700 text-white px-3 py-2 text-sm font-medium hover:bg-slate-700 transition"
            >
              <Plus className="w-4 h-4" /> Add
            </button>
          </div>
          {subtasks.length > 0 && (
            <ul className="space-y-1.5 mt-2">
              {subtasks.map((st, idx) => (
                <li
                  key={idx}
                  className="flex items-center justify-between gap-2 rounded-lg bg-white dark:bg-slate-800 px-3 py-2 text-sm border border-slate-200 dark:border-slate-700"
                >
                  <label className="flex items-center gap-2 flex-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={st.completed}
                      onChange={() => handleToggleSubtask(idx)}
                      className="rounded accent-emerald-600"
                    />
                    <span className={st.completed ? 'line-through text-slate-400' : ''}>
                      {st.title}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => handleRemoveSubtask(idx)}
                    className="text-slate-400 hover:text-red-500 transition"
                    aria-label="Remove subtask"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex justify-end gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white btn-accent transition disabled:opacity-60"
          >
            {saving ? 'Saving...' : initialTask ? 'Update Task' : 'Create Task'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
