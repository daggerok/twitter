/// <reference lib="esnext" />
// The theme (the fidelity-accounts ThemeButton of src/viewer/ui/IconButtons.tsx): light -> dark -> system (Auto), the icon is the
// theme in use (Auto carries an "A"). The toolbar and ⚙️ Settings draw this one button, so both always show the same state.
// src/theme.ts stays free of the viewer's words: its English title is the key of the Russian line
import * as React from 'react';
import { t } from '../app/i18n';
import { themeIcon, themeTitle, type ThemeMode } from '../theme';

export type Theme = { mode: ThemeMode; systemDark: boolean; dark: boolean; cycle: () => void };

export function ThemeButton({ theme }: { theme: Theme }) {
  const icon = themeIcon(theme.mode, theme.systemDark);
  const text = t(themeTitle(theme.mode, theme.systemDark));
  return (
    <button type="button" className={`tb theme ${theme.dark ? 'sun' : ''}`} title={text} aria-label={text} onClick={theme.cycle} data-theme-button={theme.mode}>
      <span aria-hidden="true" className="relative inline-flex">{icon.icon}{icon.auto && <span className="absolute -top-1 -right-1.5 text-[8px] font-bold leading-none" data-auto>A</span>}</span>
    </button>
  );
}
