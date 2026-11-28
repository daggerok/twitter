/// <reference lib="esnext" />
// copy of fidelity-accounts src/viewer/ui/LookSettings.tsx, adapted: no 👀 (twitter has no watch yet), the sync replies
// switch instead; twitter's ThemeButton and LangButton files
// The toolbar's switches once more in ⚙️ Settings: the very buttons of the toolbar, each with a line that says what it does
import * as React from 'react';
import { t } from '../app/i18n';
import { LangButton } from './LangButton';
import { SettingRow } from './SettingRow';
import { ThemeButton, type Theme } from './ThemeButton';

/** the theme and the language on one line: the theme button says its mode by its icon, so it needs no words beside it */
export function ThemeLanguageSetting({ theme }: { theme: Theme }) {
  return <SettingRow name="look" control={<><ThemeButton theme={theme} /><LangButton /></>}>{t('The language of the app')}</SettingRow>;
}

/** ⬇ opens the profile's replies page too (/with_replies), so the replies of the account are read as well */
export function RepliesSetting({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <SettingRow name="replies" control={
      <label className="tb">
        <input type="checkbox" className="size-4 cursor-pointer accent-emerald-600" checked={on} aria-label={t('sync replies too')} onChange={(e) => onChange(e.target.checked)} />
      </label>
    }>
      <b className="font-medium text-slate-700 dark:text-slate-200">{t('sync replies too')}</b>: {t('⬇ opens the profile with its replies (/with_replies)')}
    </SettingRow>
  );
}
