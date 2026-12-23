import React, { createContext, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext(null);

function getInitialTheme() {
  try {
    const scheme = localStorage.getItem('color-scheme');
    if (scheme === 'light' || scheme === 'dark') return scheme;
    const legacy = localStorage.getItem('theme');
    if (legacy === 'light' || legacy === 'dark') return legacy;
  } catch {
    // ignore storage access issues
  }
  return 'system';
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(getInitialTheme);
  const [accentTheme, setAccentTheme] = useState('theme-classic');

  const applyScheme = (mode) => {
    const meta = document.querySelector('meta[name="color-scheme"]');
    const content = mode === 'system' ? 'light dark' : mode;
    if (meta) meta.content = content;

    const systemDark =
      window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = mode === 'dark' || (mode === 'system' && systemDark);

    document.documentElement.classList.toggle('dark', isDark);
  };

  useEffect(() => {
    applyScheme(theme);
    try {
      if (theme === 'system') {
        localStorage.removeItem('color-scheme');
        localStorage.removeItem('theme');
      } else {
        localStorage.setItem('color-scheme', theme);
        localStorage.setItem('theme', theme);
      }
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-accent', accentTheme || 'theme-classic');
  }, [accentTheme]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMedia = () => {
      if (theme === 'system') applyScheme('system');
    };
    const handleStorage = (e) => {
      if (e.key === 'color-scheme' || e.key === 'theme') {
        setThemeState(getInitialTheme());
      }
    };
    media.addEventListener('change', handleMedia);
    window.addEventListener('storage', handleStorage);
    return () => {
      media.removeEventListener('change', handleMedia);
      window.removeEventListener('storage', handleStorage);
    };
  }, [theme]);

  const setTheme = (nextTheme) => {
    if (['light', 'dark', 'system'].includes(nextTheme)) {
      setThemeState(nextTheme);
    }
  };

  const toggleTheme = () => {
    const systemDark =
      window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const currentlyDark = theme === 'dark' || (theme === 'system' && systemDark);
    const target = currentlyDark ? 'light' : 'dark';
    const targetMatchesSystem = (target === 'dark') === systemDark;
    setThemeState(targetMatchesSystem ? 'system' : target);
  };

  return (
    <ThemeContext.Provider
      value={{ theme, setTheme, toggleTheme, accentTheme, setAccentTheme }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
