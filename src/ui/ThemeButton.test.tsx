/// <reference types="bun" />
/// <reference lib="esnext" />
// The theme button markup: the hooks of the plan (data-theme-button, data-auto), the title = aria-label, the icon of the theme in use
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { lang } from '../app/i18n';
import { ThemeButton } from './ThemeButton';

afterEach(() => lang.set('en'));
const draw = (mode: 'light' | 'dark' | 'system', systemDark: boolean) =>
  renderToStaticMarkup(<ThemeButton theme={{ mode, systemDark, dark: mode === 'system' ? systemDark : mode === 'dark', cycle: () => {} }} />);

test('light, dark and system: hook, icon, A badge only in system, title = aria-label', () => {
  const light = draw('light', true);
  expect(light).toContain('data-theme-button="light"');
  expect(light).toContain('☀');
  expect(light).not.toContain('data-auto');
  expect(light).toContain('title="Light theme. Click: dark theme" aria-label="Light theme. Click: dark theme"');
  const dark = draw('dark', false);
  expect(dark).toContain('🌙');
  expect(dark).toContain('class="tb theme sun"');
  expect(dark).not.toContain('data-auto');
  const auto = draw('system', true);
  expect(auto).toContain('data-theme-button="system"');
  expect(auto).toContain('🌙');
  expect(auto).toContain('data-auto');
  expect(auto).toContain('System theme, now dark. Click: light theme');
});

test('the Russian titles', () => {
  lang.set('ru');
  expect(draw('dark', false)).toContain('Тёмная тема. Нажми: как в системе');
  expect(draw('system', false)).toContain('Тема как в системе, сейчас светлая. Нажми: светлая');
});
