/// <reference lib="esnext" />
// copy of accounts src/viewer/ui/IconButtons.tsx WatchButton, adapted: Watch belongs to one X profile (the handle in the
// field), on = the profile opens on x.com in the one named tab, the pulsing dot is blue (owner 2026-11-30: "blinking blue
// dots signalizing that we are watching")
// 👀 watch a profile: the button looks the same on and off, watching shows only as the pulsing dot on it (the accounts
// way). A click while the profile in the field is watched ends the Watch; else it opens the profile on x.com, where the
// badge reads the new posts and goes on checking every few minutes.
import * as React from 'react';
import { t } from '../app/i18n';

export function WatchButton({ handle, watching, userscript, onWatch, onStop }: { handle: string; watching: boolean; userscript: string; onWatch: () => void; onStop: () => void }) {
  const text = !handle ? t('Watch on x.com (type a profile link or @handle in the field first)')
    : watching ? t('Watching @{handle} on x.com: its tab checks for new posts every few minutes and the rows here follow. Click to stop', { handle })
      : t('Watch @{handle} on x.com: the profile opens in one x.com tab (pressed again, the same tab), its badge reads the new posts and keeps watching', { handle });
  return (
    <button type="button" className="tb" data-watch-x data-watch={watching ? 'on' : 'off'} disabled={!handle || (watching && !userscript)} title={text} aria-label={text} aria-pressed={watching} onClick={watching ? onStop : onWatch}>
      <span className="relative inline-flex">👀{watching && <span className="absolute -right-1 -top-1 size-2 animate-pulse rounded-full bg-blue-500" data-watch-dot />}</span>
    </button>
  );
}
