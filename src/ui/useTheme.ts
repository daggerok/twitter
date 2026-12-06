/// <reference lib="esnext" />
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { DARK_QUERY, isDarkTheme, modeFromStorageEvent, nextThemeMode, readThemeMode, saveThemeMode, type ThemeMode } from '../theme';

const storage = (): Storage | undefined => {
  try { return globalThis.localStorage; } catch { return undefined; }
};
const systemDarkNow = (): boolean => {
  try { return globalThis.matchMedia?.(DARK_QUERY).matches ?? false; } catch { return false; }
};

// Theme state of the toolbar button (copy of accounts useTheme); system mode listens to the OS 'change' event. The html background is the
// page's own (slate-950 / slate-50), the same as the inline script of index.html sets
export function useTheme() {
  const [mode, setMode] = useState<ThemeMode>(() => readThemeMode(storage()));
  const [systemDark, setSystemDark] = useState(systemDarkNow);

  useEffect(() => {
    const mq = globalThis.matchMedia?.(DARK_QUERY);
    if (!mq) return undefined;
    const on = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  // another tab of this app saved a mode: follow it, write nothing
  useEffect(() => {
    const on = (e: StorageEvent) => {
      const next = modeFromStorageEvent(e);
      if (next) setMode(next);
    };
    globalThis.addEventListener?.('storage', on);
    return () => globalThis.removeEventListener?.('storage', on);
  }, []);

  const dark = isDarkTheme(mode, systemDark);
  // a layout effect: the class moves before any child's useEffect([dark]) reads the CSS variables (the charts kept
  // the old theme's colors one switch behind, 2026-11-22; tests/theme-order.test.tsx)
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', dark);
    root.dataset.themeMode = mode;
    root.style.backgroundColor = dark ? '#020617' : '#f8fafc';
    root.style.colorScheme = dark ? 'dark' : 'light';
  }, [dark, mode]);

  const cycle = useCallback(() => {
    setMode((m) => {
      const next = nextThemeMode(m);
      saveThemeMode(storage(), next);
      return next;
    });
  }, []);

  return { mode, systemDark, dark, cycle };
}
