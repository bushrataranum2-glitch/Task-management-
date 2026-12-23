import React, { useRef, useState } from 'react';
import {
  Bell,
  Download,
  Lock,
  Monitor,
  Moon,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import api from '../api/axios';
import Layout from '../components/Layout';
import ConfirmDialog from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';

export default function SettingsPage() {
  const { user, updateUserState } = useAuth();
  const { theme, setTheme } = useTheme();
  const { showSuccess, showError } = useToast();

  const fileInputRef = useRef(null);
  const [notifications, setNotifications] = useState(
    user?.notificationsEnabled ?? localStorage.getItem('notifications') === 'true'
  );
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  const handleThemeChange = async (nextTheme) => {
    setTheme(nextTheme);
    try {
      const { data } = await api.put('/users/profile', { themePreference: nextTheme });
      if (data.user) updateUserState(data.user);
      showSuccess(`Theme set to ${nextTheme}.`);
    } catch {
      // Theme still persisted locally
    }
  };

  const handleNotificationToggle = async (checked) => {
    setNotifications(checked);
    localStorage.setItem('notifications', String(checked));
    try {
      const { data } = await api.put('/users/profile', { notificationsEnabled: checked });
      if (data.user) updateUserState(data.user);
      showSuccess(`Notifications ${checked ? 'enabled' : 'disabled'}.`);
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to save notification preference.');
    }
  };

  const handleExportTasks = async () => {
    try {
      const { data } = await api.get('/tasks');
      const blob = new Blob([JSON.stringify(data.tasks || [], null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'TaskFlowTasks.json';
      a.click();
      URL.revokeObjectURL(url);
      showSuccess('Tasks exported from MongoDB!');
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to export tasks.');
    }
  };

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(reader.result);
        const { data } = await api.post('/tasks/migrate', {
          tasks: Array.isArray(parsed) ? parsed : [],
          isImport: true,
        });
        showSuccess(data.message || 'Tasks imported into MongoDB!');
      } catch (err) {
        showError(err.response?.data?.message || 'Invalid JSON file.');
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleClearTasks = async () => {
    try {
      await api.delete('/tasks');
      setClearConfirmOpen(false);
      showSuccess('All tasks deleted from your account.');
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to delete tasks.');
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    try {
      await api.put('/users/password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      showSuccess('Password updated successfully!');
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to update password.');
    }
  };

  return (
    <Layout title="Settings" subtitle="Customize appearance, notifications, data backup, and account security.">
      <div className="max-w-4xl space-y-1">
        {/* Appearance */}
        <section className="border-t border-slate-200 py-5 dark:border-slate-800">
          <h2 className="text-sm font-semibold mb-1">Appearance</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Choose a color scheme or follow your system.
          </p>
          <div className="flex flex-wrap gap-3">
            {[
              { id: 'light', label: 'Light Mode', icon: Sun },
              { id: 'dark', label: 'Dark Mode', icon: Moon },
              { id: 'system', label: 'System Default', icon: Monitor },
            ].map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleThemeChange(opt.id)}
                  className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium border transition ${
                    theme === opt.id
                      ? 'btn-accent text-white border-transparent'
                      : 'border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {opt.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Notifications */}
        <section className="flex items-center justify-between gap-4 border-t border-slate-200 py-5 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="text-slate-500 dark:text-slate-400">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">Task notifications</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Enable in-app reminders and gamification notifications.
              </p>
            </div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={notifications}
              onChange={(e) => handleNotificationToggle(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-10 h-6 bg-slate-300 dark:bg-slate-700 rounded-full peer peer-checked:bg-taskflow-primary after:content-[''] after:absolute after:top-1 after:left-1 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-4" />
          </label>
        </section>

        {/* Export / Import / Clear Data */}
        <section className="border-t border-slate-200 py-5 dark:border-slate-800">
          <h2 className="text-sm font-semibold mb-1">Task data</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Export a backup, import tasks, or clear your workspace.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleExportTasks}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-[13px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <Download className="w-4 h-4" />
              Export Tasks JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg btn-accent text-white px-3 py-2 text-[13px] font-medium transition"
            >
              <Upload className="w-4 h-4" />
              Import Tasks JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => setClearConfirmOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-900/70 px-3 py-2 text-[13px] font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
            >
              <Trash2 className="w-4 h-4" />
              Clear All Tasks
            </button>
          </div>
        </section>

        {/* Security: Change Password */}
        <form
          onSubmit={handlePasswordChange}
          className="space-y-4 border-t border-slate-200 py-5 dark:border-slate-800"
        >
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Lock className="w-4 h-4 text-slate-500" />
            Change Password
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password"
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 6 chars)"
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg btn-accent px-4 py-2 text-sm font-medium text-white transition"
          >
            Update Password
          </button>
        </form>
      </div>

      <ConfirmDialog
        open={clearConfirmOpen}
        title="Clear All Tasks?"
        message="This will permanently delete all tasks stored in your MongoDB account. Your XP, level, and achievements will remain intact."
        confirmText="Delete All Tasks"
        onConfirm={handleClearTasks}
        onCancel={() => setClearConfirmOpen(false)}
      />
    </Layout>
  );
}
