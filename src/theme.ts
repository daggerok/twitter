/// <reference lib="esnext" />
// Theme modes of the toolbar button: light -> dark -> system -> light.
// system ("Auto") follows matchMedia('(prefers-color-scheme: dark)') live. Copy of accounts src/shared/theme (pattern theme-toggle).
// Until 2026-12-05 twitter's Auto was a clock (dark 19:00 to 07:00); a saved `auto` is not a mode now and reads as system.
// The inline script in src/index.html repeats isDarkTheme(readThemeMode(...)); src/theme-inline.test.ts keeps both in step.
export const THEME_MODES = ['light', 'dark', 'system'] as const;
export type ThemeMode = (typeof THEME_MODES)[number];
export const THEME_KEY = 'twitter-theme';
export const DEFAULT_THEME_MODE: ThemeMode = 'system';
export const DARK_QUERY = '(prefers-color-scheme: dark)';

export const isThemeMode = (v: unknown): v is ThemeMode => typeof v === 'string' && (THEME_MODES as readonly string[]).indexOf(v) >= 0;

export const nextThemeMode = (m: ThemeMode): ThemeMode => (m === 'light' ? 'dark' : m === 'dark' ? 'system' : 'light');

export const isDarkTheme = (m: ThemeMode, systemDark: boolean): boolean => (m === 'system' ? systemDark : m === 'dark');

// The icon is the theme in use, like every icon switch of the app (owner 2026-11-25: "if I see some button it should
// represent what is enabled"; a sun on the dark page read as "light" while a click went to the system mode): a sun for
// light, a moon for dark, and for system the one the system shows now with an "A" badge. The title says what a click does
export const themeIcon = (m: ThemeMode, systemDark: boolean): { icon: string; auto: boolean } =>
  m === 'system' ? { icon: systemDark ? '🌙' : '☀', auto: true } : { icon: m === 'dark' ? '🌙' : '☀', auto: false };

export const themeTitle = (m: ThemeMode, systemDark: boolean): string =>
  m === 'light'
    ? 'Light theme. Click: dark theme'
    : m === 'dark'
      ? 'Dark theme. Click: system theme'
      : `System theme, now ${systemDark ? 'dark' : 'light'}. Click: light theme`;

type KeyValue = Pick<Storage, 'getItem' | 'setItem'>;

export function readThemeMode(storage: KeyValue | undefined): ThemeMode {
  try {
    const v = storage?.getItem(THEME_KEY);
    return isThemeMode(v) ? v : DEFAULT_THEME_MODE;
  } catch {
    return DEFAULT_THEME_MODE;
  }
}

export function saveThemeMode(storage: KeyValue | undefined, m: ThemeMode): void {
  try {
    storage?.setItem(THEME_KEY, m);
  } catch {
    // private window or blocked storage: the choice lives until reload
  }
}

/** Another tab of this app saved a mode: the mode to show, or null when the event is about another key. Never written back */
export const modeFromStorageEvent = (e: { key: string | null; newValue: string | null }): ThemeMode | null =>
  e.key === THEME_KEY ? (isThemeMode(e.newValue) ? e.newValue : DEFAULT_THEME_MODE) : null;
