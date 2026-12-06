/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
import { describe, expect, test } from 'bun:test';
import { DEFAULT_THEME_MODE, THEME_KEY, isDarkTheme, isThemeMode, modeFromStorageEvent, nextThemeMode, readThemeMode, saveThemeMode, themeIcon, themeTitle } from './theme';
import { THEME_KEY as STORAGE_THEME_KEY } from './app/storage';

const memory = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

describe('theme modes', () => {
  test('cycles light -> dark -> system -> light', () => {
    expect(nextThemeMode('light')).toBe('dark');
    expect(nextThemeMode('dark')).toBe('system');
    expect(nextThemeMode('system')).toBe('light');
  });
  test('dark only for dark, or system when the OS is dark', () => {
    expect([isDarkTheme('light', true), isDarkTheme('dark', false), isDarkTheme('system', true), isDarkTheme('system', false)]).toEqual([false, true, true, false]);
  });
  test('icon is the theme in use, system shows the current one with an A', () => {
    expect(themeIcon('light', true)).toEqual({ icon: '☀', auto: false });
    expect(themeIcon('dark', false)).toEqual({ icon: '🌙', auto: false });
    expect(themeIcon('system', true)).toEqual({ icon: '🌙', auto: true });
    expect(themeIcon('system', false)).toEqual({ icon: '☀', auto: true });
  });
  test('title names the mode in use and what a click does', () => {
    expect(themeTitle('light', false)).toBe('Light theme. Click: dark theme');
    expect(themeTitle('dark', false)).toBe('Dark theme. Click: system theme');
    expect(themeTitle('system', true)).toBe('System theme, now dark. Click: light theme');
    expect(themeTitle('system', false)).toBe('System theme, now light. Click: light theme');
  });
  test('storage: system by default, the old clock value auto and junk read as system, throwing storage is safe', () => {
    expect(readThemeMode(undefined)).toBe(DEFAULT_THEME_MODE);
    expect(readThemeMode(memory({ [THEME_KEY]: 'auto' }))).toBe('system');
    expect(readThemeMode(memory({ [THEME_KEY]: 'true' }))).toBe('system');
    expect(readThemeMode(memory({ [THEME_KEY]: 'dark' }))).toBe('dark');
    expect(readThemeMode(memory({ [THEME_KEY]: 'light' }))).toBe('light');
    const boom = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    expect(readThemeMode(boom)).toBe('system');
    expect(() => saveThemeMode(boom, 'dark')).not.toThrow();
    const s = memory();
    saveThemeMode(s, 'light');
    expect(s.m.get(THEME_KEY)).toBe('light');
    expect(isThemeMode('auto')).toBe(false);
    expect(THEME_KEY).toBe('twitter-theme');
    expect(STORAGE_THEME_KEY).toBe(THEME_KEY);
  });
  test('another tab: its key is followed, other keys ignored, a removed key or junk means system', () => {
    expect(modeFromStorageEvent({ key: THEME_KEY, newValue: 'dark' })).toBe('dark');
    expect(modeFromStorageEvent({ key: 'other-theme', newValue: 'dark' })).toBeNull();
    expect(modeFromStorageEvent({ key: THEME_KEY, newValue: null })).toBe('system');
    expect(modeFromStorageEvent({ key: THEME_KEY, newValue: 'auto' })).toBe('system');
  });
});
