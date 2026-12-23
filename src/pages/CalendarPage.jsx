import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Check, AlertCircle } from 'lucide-react';
import api from '../api/axios';
import Layout from '../components/Layout';
import TaskModal from '../components/TaskModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { addDays, formatReadableDate, getLocalDateKey, getStartOfWeek, isOverdue } from '../utils/dateUtils';

export default function CalendarPage() {
  const { updateUserState } = useAuth();
  const { showSuccess, showError, celebrateGamification } = useToast();

  const [tasks, setTasks] = useState([]);
  const [viewType, setViewType] = useState('month'); // month | week
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [selectedDateKey, setSelectedDateKey] = useState(() => getLocalDateKey());
  const [modalOpen, setModalOpen] = useState(false);

  const todayKey = getLocalDateKey();

  const loadTasks = useCallback(async () => {
    try {
      const { data } = await api.get('/tasks');
      setTasks(data.tasks || []);
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to load calendar tasks.');
    }
  }, [showError]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const tasksByDate = useMemo(() => {
    const map = new Map();
    for (const t of tasks) {
      if (!t.dueDate) continue;
      if (!map.has(t.dueDate)) map.set(t.dueDate, []);
      map.get(t.dueDate).push(t);
    }
    return map;
  }, [tasks]);

  const monthCells = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDayIndex; i++) cells.push(null);
    for (let day = 1; day <= totalDays; day++) {
      const dt = new Date(year, month, day);
      cells.push({
        day,
        dateKey: getLocalDateKey(dt),
      });
    }
    return cells;
  }, [cursorDate]);

  const weekCells = useMemo(() => {
    const start = getStartOfWeek(cursorDate);
    return Array.from({ length: 7 }, (_, i) => {
      const dt = addDays(start, i);
      return {
        day: dt.getDate(),
        weekday: dt.toLocaleDateString('en-US', { weekday: 'short' }),
        dateKey: getLocalDateKey(dt),
      };
    });
  }, [cursorDate]);

  const handleNavigate = (dir) => {
    if (viewType === 'month') {
      setCursorDate(new Date(cursorDate.getFullYear(), cursorDate.getMonth() + dir, 1));
    } else {
      setCursorDate(addDays(cursorDate, dir * 7));
    }
  };

  const handleCreateTask = async (payload) => {
    const { data } = await api.post('/tasks', payload);
    if (data.user) updateUserState(data.user);
    if (data.gamification) celebrateGamification(data.gamification);
    else showSuccess('Task scheduled!');
    await loadTasks();
  };

  const handleToggleTask = async (taskId) => {
    try {
      const { data } = await api.patch(`/tasks/${taskId}/toggle`);
      if (data.user) updateUserState(data.user);
      if (data.gamification) celebrateGamification(data.gamification);
      await loadTasks();
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to update task.');
    }
  };

  const selectedTasks = tasksByDate.get(selectedDateKey) || [];
  const headerLabel =
    viewType === 'month'
      ? cursorDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      : `Week of ${formatReadableDate(weekCells[0]?.dateKey)}`;

  return (
    <Layout
      title="Calendar"
      subtitle="See what's due and plan work around the days ahead."
      actions={
        <div className="flex items-center gap-2">
          <div className="inline-flex border-b border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setViewType('month')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                viewType === 'month'
                  ? 'border-b-2 border-taskflow-primary text-slate-900 dark:text-white'
                  : 'border-b-2 border-transparent text-slate-500 dark:text-slate-400'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setViewType('week')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                viewType === 'week'
                  ? 'border-b-2 border-taskflow-primary text-slate-900 dark:text-white'
                  : 'border-b-2 border-transparent text-slate-500 dark:text-slate-400'
              }`}
            >
              Weekly
            </button>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg btn-accent px-3 py-2 text-xs sm:text-sm font-medium text-white transition"
          >
            <Plus className="w-4 h-4" /> Add on {selectedDateKey}
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        {/* Calendar Grid */}
        <div className="xl:col-span-2 min-w-0">
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={() => handleNavigate(-1)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              aria-label="Previous period"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">{headerLabel}</h2>
            <button
              type="button"
              onClick={() => handleNavigate(1)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              aria-label="Next period"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className={`calendar-scroll ${viewType === 'week' ? 'overflow-x-auto' : ''}`}>
            <div className={`grid grid-cols-7 text-center text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1 ${
              viewType === 'week' ? 'calendar-week-grid' : ''
            }`}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-1.5">
                  {d}
                </div>
              ))}
            </div>

          <div className={`calendar-days grid grid-cols-7 gap-2 ${
            viewType === 'week' ? 'calendar-week-grid' : ''
          }`}>
            {(viewType === 'month' ? monthCells : weekCells).map((cell, idx) => {
              if (!cell) return <div key={`empty-${idx}`} className="min-h-[80px]" />;
              const dayTasks = tasksByDate.get(cell.dateKey) || [];
              const hasOverdue = dayTasks.some((t) => isOverdue(t, todayKey));
              const allDone = dayTasks.length > 0 && dayTasks.every((t) => t.status === 'Completed');
              const isSelected = cell.dateKey === selectedDateKey;
              const isToday = cell.dateKey === todayKey;

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => setSelectedDateKey(cell.dateKey)}
                  className={`text-left rounded-md p-1.5 sm:p-2 transition flex flex-col justify-between ${
                    viewType === 'week' ? 'min-h-[160px]' : 'min-h-[82px]'
                  } ${
                    isSelected
                      ? 'bg-rose-50 dark:bg-rose-950/30'
                      : isToday
                      ? 'bg-slate-100/80 dark:bg-slate-800/70'
                      : 'hover:bg-slate-100/70 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`text-xs font-bold ${
                        isToday ? 'text-taskflow-primary' : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {cell.day}
                    </span>
                    {dayTasks.length > 0 && (
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          hasOverdue
                            ? 'bg-rose-500'
                            : allDone
                            ? 'bg-emerald-500'
                            : 'bg-taskflow-primary'
                        }`}
                      />
                    )}
                  </div>

                  {dayTasks.length > 0 && (
                    <div className="mt-1 space-y-1 w-full">
                      {dayTasks.slice(0, viewType === 'week' ? 4 : 2).map((t) => (
                        <div
                          key={t._id}
                          className={`truncate rounded px-1.5 py-0.5 text-[10px] font-medium ${
                            t.status === 'Completed'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 line-through'
                              : isOverdue(t, todayKey)
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300'
                              : 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300'
                          }`}
                        >
                          {t.title}
                        </div>
                      ))}
                      {dayTasks.length > (viewType === 'week' ? 4 : 2) && (
                        <p className="text-[10px] text-slate-400">
                          +{dayTasks.length - (viewType === 'week' ? 4 : 2)} more
                        </p>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
          </div>

          {/* Legend */}
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-taskflow-primary" /> Scheduled
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Completed
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Overdue
            </span>
          </div>
        </div>

        {/* Selected Date Panel */}
        <div className="flex flex-col xl:border-l xl:border-slate-200 xl:pl-6 dark:xl:border-slate-800">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                {formatReadableDate(selectedDateKey)}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {selectedTasks.length} task{selectedTasks.length === 1 ? '' : 's'} due
              </p>
            </div>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="p-1.5 rounded-md btn-accent text-white transition"
              aria-label="Create task on selected date"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {selectedTasks.length === 0 ? (
            <div className="flex-1 flex flex-col items-start justify-center py-8">
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">
                No tasks scheduled on this date.
              </p>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="text-xs font-medium text-taskflow-primary hover:underline"
              >
                + Schedule a Task
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {selectedTasks.map((task) => {
                const overdue = isOverdue(task, todayKey);
                return (
                  <div
                    key={task._id}
                    className={`py-3 ${
                      overdue ? 'border-l-2 border-rose-500 pl-3' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => handleToggleTask(task._id)}
                        className={`mt-0.5 w-[18px] h-[18px] rounded-full flex items-center justify-center border transition shrink-0 ${
                          task.status === 'Completed'
                            ? 'bg-emerald-500 border-emerald-500 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {task.status === 'Completed' && <Check className="w-3.5 h-3.5" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-semibold ${
                            task.status === 'Completed' ? 'line-through text-slate-400' : ''
                          }`}
                        >
                          {task.title}
                        </p>
                        {task.description && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                            {task.description}
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-medium">
                          <span className="text-slate-500 dark:text-slate-400">
                            {task.category}
                          </span>
                          <span>
                            {task.priority}
                          </span>
                          {overdue && (
                            <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                              <AlertCircle className="w-3 h-3" /> Overdue
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <TaskModal
        open={modalOpen}
        defaultDueDate={selectedDateKey}
        onClose={() => setModalOpen(false)}
        onSave={handleCreateTask}
      />
    </Layout>
  );
}
