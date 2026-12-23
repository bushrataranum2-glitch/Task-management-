import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../api/axios';
import { useTheme } from './ThemeContext';

const EMAIL_REQUEST_TIMEOUT_MS = 60_000;

const AuthContext = createContext(null);

function readLegacyLocalTasks() {
  try {
    const raw = localStorage.getItem('tasks');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [legacyTasksCount, setLegacyTasksCount] = useState(() => readLegacyLocalTasks().length);
  const { setAccentTheme, setTheme } = useTheme();

  const syncThemeFromUser = useCallback(
    (userData) => {
      if (!userData) return;
      if (userData.equippedTheme) setAccentTheme(userData.equippedTheme);
      if (userData.themePreference && ['light', 'dark', 'system'].includes(userData.themePreference)) {
        // Respect explicit user preference when set on account
        const hasLocal = Boolean(localStorage.getItem('color-scheme') || localStorage.getItem('theme'));
        if (!hasLocal) setTheme(userData.themePreference);
      }
    },
    [setAccentTheme, setTheme]
  );

  const fetchMe = useCallback(async () => {
    const token = localStorage.getItem('taskflow_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      syncThemeFromUser(data.user);
    } catch {
      localStorage.removeItem('taskflow_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [syncThemeFromUser]);

  useEffect(() => {
    fetchMe();
    const onUnauthorized = () => setUser(null);
    window.addEventListener('taskflow:unauthorized', onUnauthorized);
    return () => window.removeEventListener('taskflow:unauthorized', onUnauthorized);
  }, [fetchMe]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('taskflow_token', data.token);
    setUser(data.user);
    syncThemeFromUser(data.user);
    setLegacyTasksCount(readLegacyLocalTasks().length);
    return data.user;
  };

  const beginRegistration = async (username, email) => {
    const { data } = await api.post(
      '/auth/register',
      { username, email },
      { timeout: EMAIL_REQUEST_TIMEOUT_MS }
    );
    return data;
  };

  const resendRegistrationOtp = async (challengeId) => {
    const { data } = await api.post(
      '/auth/register/resend',
      { challengeId },
      { timeout: EMAIL_REQUEST_TIMEOUT_MS }
    );
    return data;
  };

  const completeRegistration = async (challengeId, otp, password) => {
    const { data } = await api.post('/auth/register/verify', { challengeId, otp, password });
    localStorage.setItem('taskflow_token', data.token);
    setUser(data.user);
    syncThemeFromUser(data.user);
    setLegacyTasksCount(readLegacyLocalTasks().length);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('taskflow_token');
    setUser(null);
    setAccentTheme('theme-classic');
  };

  const updateUserState = useCallback(
    (nextUser) => {
      if (!nextUser) return;
      setUser(nextUser);
      if (nextUser.equippedTheme) setAccentTheme(nextUser.equippedTheme);
    },
    [setAccentTheme]
  );

  const migrateLegacyTasks = async () => {
    const localTasks = readLegacyLocalTasks();
    if (!localTasks.length) return { importedCount: 0 };
    const { data } = await api.post('/tasks/migrate', { tasks: localTasks });
    if (data.user) updateUserState(data.user);
    // Keep backup copy until user verifies or explicitly clears; mark migrated
    localStorage.setItem('taskflow_legacy_migrated', 'true');
    setLegacyTasksCount(0);
    return data;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        beginRegistration,
        resendRegistrationOtp,
        completeRegistration,
        logout,
        refreshUser: fetchMe,
        updateUserState,
        legacyTasksCount:
          user && !user.migratedLocalTasks && !localStorage.getItem('taskflow_legacy_migrated')
            ? legacyTasksCount
            : 0,
        migrateLegacyTasks,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
