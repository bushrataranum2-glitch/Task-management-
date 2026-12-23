import React, { useState } from 'react';
import { Database, ArrowRight, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function MigrationBanner({ onMigrated }) {
  const { legacyTasksCount, migrateLegacyTasks } = useAuth();
  const { showSuccess, showError } = useToast();
  const [migrating, setMigrating] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  if (!legacyTasksCount || dismissed) return null;

  const handleMigrate = async () => {
    setMigrating(true);
    try {
      const res = await migrateLegacyTasks();
      showSuccess(res.message || `Migrated ${res.importedCount} local task(s) to MongoDB!`);
      if (onMigrated) onMigrated();
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to migrate local tasks.');
    } finally {
      setMigrating(false);
    }
  };

  return (
    <div className="mb-6 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-taskflow-surfaceDark p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-taskflow-primary shrink-0">
          <Database className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Local Storage Tasks Detected ({legacyTasksCount})
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            We found {legacyTasksCount} task(s) saved in your browser&apos;s Local Storage from an earlier session. Import them safely into your MongoDB account?
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={handleMigrate}
          disabled={migrating}
          className="inline-flex items-center gap-1.5 rounded-xl btn-accent px-4 py-2 text-xs sm:text-sm font-semibold text-white transition disabled:opacity-60"
        >
          {migrating ? 'Migrating...' : 'Migrate to MongoDB'}
          <ArrowRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="p-2 rounded-xl text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition"
          aria-label="Dismiss migration banner"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
