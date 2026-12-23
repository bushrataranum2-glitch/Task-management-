import React, { createContext, useCallback, useContext, useState } from 'react';
import { Award, CheckCircle2, Coins, Sparkles, X, AlertCircle } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [levelUpModal, setLevelUpModal] = useState(null);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (toast) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-4), { id, ...toast }]);
      setTimeout(() => removeToast(id), toast.duration || 4000);
    },
    [removeToast]
  );

  const showSuccess = useCallback(
    (message) => addToast({ type: 'success', message }),
    [addToast]
  );

  const showError = useCallback(
    (message) => addToast({ type: 'error', message, duration: 5000 }),
    [addToast]
  );

  const celebrateGamification = useCallback(
    (gamification) => {
      if (!gamification) return;
      if (gamification.alreadyRewarded) {
        addToast({
          type: 'info',
          message: 'Task completed! (XP was already claimed for this task earlier.)',
        });
        return;
      }

      if (gamification.xpGained > 0 || gamification.coinsGained > 0) {
        addToast({
          type: 'xp',
          xp: gamification.xpGained,
          coins: gamification.coinsGained,
          message: `Task Completed! +${gamification.xpGained} XP • +${gamification.coinsGained} Coins`,
          duration: 4500,
        });
      }

      if (gamification.unlockedAchievements?.length) {
        gamification.unlockedAchievements.forEach((ach) => {
          addToast({
            type: 'achievement',
            title: `Achievement Unlocked: ${ach.title}`,
            message: `${ach.description} (+${ach.rewardXP} XP, +${ach.rewardCoins} Coins)`,
            duration: 6000,
          });
        });
      }

      if (gamification.completedChallenges?.length) {
        gamification.completedChallenges.forEach((ch) => {
          addToast({
            type: 'achievement',
            title: `Challenge Complete: ${ch.title}`,
            message: `Earned +${ch.rewardXP} XP and +${ch.rewardCoins} Coins!`,
            duration: 5500,
          });
        });
      }

      if (gamification.leveledUp) {
        setLevelUpModal({
          level: gamification.newLevel,
          title: gamification.levelTitle,
        });
      }
    },
    [addToast]
  );

  return (
    <ToastContext.Provider
      value={{ addToast, showSuccess, showError, celebrateGamification }}
    >
      {children}

      {/* Toast Stack */}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto animate-pop-in flex items-start gap-3 rounded-xl px-4 py-3 shadow-md border ${
              toast.type === 'error'
                ? 'bg-red-50/95 dark:bg-red-950/90 border-red-200 dark:border-red-800 text-red-900 dark:text-red-100'
                : toast.type === 'xp'
                ? 'bg-slate-900 text-white border-slate-700'
                : toast.type === 'achievement'
                ? 'bg-amber-50/95 dark:bg-amber-950/90 border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-100'
                : 'bg-white/95 dark:bg-slate-800/95 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100'
            }`}
          >
            <div className="mt-0.5 shrink-0">
              {toast.type === 'error' && <AlertCircle className="w-5 h-5 text-red-500" />}
              {toast.type === 'success' && (
                <CheckCircle2 className="w-5 h-5 text-emerald-500" />
              )}
              {toast.type === 'xp' && <Sparkles className="w-5 h-5 text-amber-400" />}
              {toast.type === 'achievement' && <Award className="w-5 h-5 text-amber-500" />}
              {toast.type === 'info' && <Coins className="w-5 h-5 text-slate-500" />}
            </div>
            <div className="flex-1 text-sm">
              {toast.title && <p className="font-semibold">{toast.title}</p>}
              <p className="leading-snug">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              className="opacity-60 hover:opacity-100 transition-opacity"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Level-Up Celebration Banner Modal */}
      {levelUpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="animate-pop-in max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-6 text-center shadow-2xl">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 dark:bg-rose-950/40 text-taskflow-primary">
              <Sparkles className="w-6 h-6" />
            </div>
            <p className="text-xs font-semibold uppercase tracking-wide text-taskflow-primary">
              Level Up!
            </p>
            <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              Level {levelUpModal.level} — {levelUpModal.title}
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Awesome momentum! Your consistent focus is paying off. Keep completing tasks and challenges to climb even higher.
            </p>
            <button
              type="button"
              onClick={() => setLevelUpModal(null)}
              className="mt-5 w-full rounded-xl btn-accent px-5 py-2.5 text-sm font-semibold text-white transition"
            >
              Continue
            </button>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
