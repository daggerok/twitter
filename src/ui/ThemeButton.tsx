/// <reference lib="esnext" />
// The theme (the fidelity-accounts ThemeButton of src/viewer/ui/IconButtons.tsx): light -> dark -> auto, the icon says
// the mode (auto carries an "A"). The toolbar and ⚙️ Settings draw this one button, so both always show the same state.
// src/theme.ts stays free of the viewer's words: its English title is the key of the Russian line
import * as React from 'react';
import { t } from '../app/i18n';
import { themeIcon, themeTitle, type ThemeMode } from '../theme';

export type Theme = { mode: ThemeMode; night: boolean; dark: boolean; cycle: () => void };

export function ThemeButton({ theme }: { theme: Theme }) {
  const icon = themeIcon(theme.mode, theme.night);
  const text = t(themeTitle(theme.mode, theme.night));
  return (
    <button type="button" className={`tb theme ${theme.dark ? 'sun' : ''}`} title={text} aria-label={text} onClick={theme.cycle} data-theme-mode={theme.mode}>
      <span aria-hidden="true" className="relative inline-flex">{icon.icon}{icon.auto && <span className="absolute -top-1.5 -right-2 text-[8px] font-bold leading-none" data-auto>A</span>}</span>
    </button>
  );
}
