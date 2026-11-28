/// <reference lib="esnext" />
// copy of fidelity-accounts src/viewer/ui/NotifySetting.tsx, adapted: twitter's NotifyButton (state from the bridge) and words
// 🔔 Notifications in ⚙️ (off by default): the same switch as 🔔 on the badge on x.com, kept in the script's storage;
// needs the script, which sends them
import * as React from 'react';
import { t } from '../app/i18n';
import { NotifyButton } from './NotifyButton';
import { SettingRow } from './SettingRow';

export function NotifySetting({ on, userscript }: { on: boolean; userscript: string }) {
  return (
    <SettingRow name="notify" control={<NotifyButton on={on} userscript={userscript} />}>
      {userscript ? t('Notifications of the userscript: when a run ends or a write to the sheet fails') : t('Needs the script: install it under Get started.')}
    </SettingRow>
  );
}
