/// <reference lib="esnext" />
import * as React from 'react';
import { t } from '../app/i18n';
import { setNotify } from '../bridge';

/** 🔔 on, 🔕 off: one button whose icon is the state (the fidelity-accounts NotifyButton). Needs the userscript, which sends them. */
export function NotifyButton({ on, userscript }: { on: boolean; userscript: string }) {
  const text = !userscript ? t('Install the userscript first') : on ? t('Notifications on. Click to switch them off') : t('Notifications off. Click to switch them on');
  return (
    <button type="button" className="tb" data-notify={on ? 'on' : 'off'} disabled={!userscript} title={text} aria-label={text} aria-pressed={on} onClick={() => setNotify(!on)}>
      <span aria-hidden="true">{on ? '🔔' : '🔕'}</span>
    </button>
  );
}
