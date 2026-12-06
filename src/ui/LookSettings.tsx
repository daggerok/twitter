/// <reference lib="esnext" />
// copy of fidelity-accounts src/viewer/ui/LookSettings.tsx, adapted: no 👀 row (twitter's 👀 opens x.com, Watch is
// switched in the badge there); twitter's ThemeButton and LangButton files
// The toolbar's switches once more in ⚙️ Settings: the very buttons of the toolbar, each with a line that says what it does
import * as React from 'react';
import { t } from '../app/i18n';
import { LangButton } from './LangButton';
import { SettingRow } from './SettingRow';
import { ThemeButton, type Theme } from './ThemeButton';

/** the theme and the language on one line: the theme button says its mode by its icon, so it needs no words beside it */
export function ThemeLanguageSetting({ theme }: { theme: Theme }) {
  return <SettingRow name="look" control={<><ThemeButton theme={theme} /><LangButton /></>}>{t('The theme and the language of the app. The theme button moves Light, Dark, Auto; an A on its icon means Auto: the page follows the theme of your system at once')}</SettingRow>;
}
