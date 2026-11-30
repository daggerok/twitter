/// <reference lib="esnext" />
// =========================================================================
// Viewer side of the userscript (daggerok.github.io/twitter and localhost): a postMessage bridge
// between the page and Tampermonkey storage. The page cannot read GM storage itself, so:
//   page -> script  { source: 'xsync-page',   type: 'hello' }                      -> script answers hello + outbox + runs + status
//   page -> script  { source: 'xsync-page',   type: 'ack',  ids: [batchId, ...] }  -> those batches leave the outbox
//   page -> script  { source: 'xsync-page',   type: 'meta', handle, newestId, count } -> stored for incremental runs
//   page -> script  { source: 'xsync-page',   type: 'notify', on }                 -> the 🔔 switch (shared/notice.ts)
//   page -> script  { source: 'xsync-page',   type: 'command', kind: 'read', handle } -> ↻ asks the x.com tab of the profile to
//                   read it (shared/command.ts): stored when the 10 minute gap allows, answered with `command`
//   script -> page  { source: 'xsync-script', type: 'hello' | 'outbox' | 'runs' | 'status' | 'notify' | 'notice' | 'written' | 'command', ... }
// Both sides accept a message only from their own origin (`event.origin === location.origin`) with the source tag.
// =========================================================================
import { COMMAND_KEY, isCommandHandle, readAtKey, readWaitMs } from '../../shared/command';
import { NOTICE_KEY, NOTIFY_KEY, VIEWER_BEAT_MS, VIEWER_KEY } from '../../shared/notice';
import { gmDel, gmGet, gmOnChange, gmSet, GOOGLE_KEY, KEYS, pageWindow, type Batch, type Run, type Status } from './gm';
import { isCredsFresh, type GoogleCreds } from '../../shared/post';
import { WRITTEN_KEY } from '../../shared/written';

type PageMessage =
  | { source: 'xsync-page'; type: 'hello' }
  | { source: 'xsync-page'; type: 'ack'; ids: string[] }
  | { source: 'xsync-page'; type: 'notify'; on: boolean }
  | { source: 'xsync-page'; type: 'watch-off' }
  | { source: 'xsync-page'; type: 'command'; kind: 'read'; handle: string }
  | { source: 'xsync-page'; type: 'meta'; handle: string; newestId: string; count: number };

// Tampermonkey hands the script a wrapped `window` in some modes: messages go through and come from the real page window,
// so the check is the origin plus the source tag, never `event.source === window` (it was false under the wrapper and
// every message of the page was dropped, 2.0.2)
const send = (msg: Record<string, unknown>): void => {
  pageWindow().postMessage({ source: 'xsync-script', ...msg }, location.origin);
};

export function installViewerBridge(version: string): void {
  // a DOM stamp the page can read from any world, even when postMessage never arrives: tells "script runs" from "script absent"
  const stamp = () => { try { document.documentElement.dataset.xsync = version; } catch { /* ignore */ } };
  stamp();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', stamp);
  const pushOutbox = () => send({ type: 'outbox', batches: gmGet<Batch[]>(KEYS.outbox, []) });
  const pushRuns = () => send({ type: 'runs', runs: gmGet<Run[]>(KEYS.runs, []) });
  const pushStatus = () => send({ type: 'status', status: gmGet<Status | null>(KEYS.status, null) });
  const pushWatch = () => { const w = gmGet<{ handle?: unknown } | null>(KEYS.watch, null); send({ type: 'watch', handle: w && typeof w.handle === 'string' ? w.handle : '' }); };
  const pushNotify = () => send({ type: 'notify', on: gmGet<boolean>(NOTIFY_KEY, false) === true });

  pageWindow().addEventListener('message', (event: MessageEvent) => {
    if (event.origin !== location.origin) return;
    const data = event.data as Partial<PageMessage> | null;
    if (!data || data.source !== 'xsync-page') return;
    if (data.type === 'hello') {
      send({ type: 'hello', version });
      pushOutbox();
      pushRuns();
      pushStatus();
      pushNotify();
      pushWatch();
    } else if (data.type === 'watch-off') {
      // 👀 pressed in the viewer while it shows watching: the Watch ends, the x.com tab sees the change (main.ts)
      gmDel(KEYS.watch);
      pushWatch();
    } else if (data.type === 'notify') {
      gmSet(NOTIFY_KEY, data.on === true);
      pushNotify();
    } else if (data.type === 'command' && data.kind === 'read' && isCommandHandle(data.handle)) {
      // at most one read per profile in 10 minutes, whatever posts the ask (any page of this origin can): the time an
      // x.com tab took the last one decides; the tab of the profile picks the stored command up (main.ts)
      const now = Date.now();
      const waitMs = readWaitMs(gmGet<unknown>(readAtKey(data.handle), null), now);
      if (!waitMs) gmSet(COMMAND_KEY, { at: now, handle: data.handle, kind: 'read' });
      send({ type: 'command', handle: data.handle, accepted: !waitMs, waitMs });
    } else if (data.type === 'ack' && Array.isArray(data.ids)) {
      const ids = new Set(data.ids.filter((x): x is string => typeof x === 'string'));
      const left = gmGet<Batch[]>(KEYS.outbox, []).filter((b) => !ids.has(b.id));
      gmSet(KEYS.outbox, left);
      send({ type: 'outbox', batches: left });
    } else if (data.type === 'meta' && typeof data.handle === 'string' && typeof data.newestId === 'string') {
      const newest = (data as { newest?: unknown }).newest;
      gmSet(KEYS.meta(data.handle), { newestId: data.newestId, newest: newest && typeof newest === 'object' ? newest : null, count: Number(data.count) || 0, updatedAt: new Date().toISOString() });
    }
  });

  // the viewer puts its Google token, expiry and spreadsheet id into a DOM attribute (same origin page, token already
  // in its memory); polled here because the DOM is shared by every world, unlike messages. Stored for the x.com side.
  let lastCreds = '';
  const pullCreds = () => {
    try {
      const raw = document.documentElement.dataset.xsyncGoogle || '';
      if (raw === lastCreds) return;
      lastCreds = raw;
      if (!raw) { gmSet(GOOGLE_KEY, null); return; }
      const c = JSON.parse(raw) as GoogleCreds;
      gmSet(GOOGLE_KEY, isCredsFresh(c) ? c : null);
    } catch { /* bad json: keep the last */ }
  };
  pullCreds();
  setInterval(pullCreds, 2000);

  // notifications (shared/notice.ts): the 🔔 switch both ways, the newest notice and the mark of a write to the sheet as
  // they come from x.com (never the stored ones on hello: the viewer shows what happens now), and the heartbeat of a
  // visible viewer tab, so x.com sends a browser notification only when no viewer is on screen
  // 👀 Watch as the x.com side keeps it ({ handle, since } or nothing): the viewer shows it as the pulsing dot on its 👀
  gmOnChange(KEYS.watch, pushWatch);
  gmOnChange(NOTIFY_KEY, pushNotify);
  gmOnChange(NOTICE_KEY, (notice) => send({ type: 'notice', notice }));
  gmOnChange(WRITTEN_KEY, (written) => send({ type: 'written', written }));
  const beat = () => { if (document.visibilityState === 'visible') gmSet(VIEWER_KEY, Date.now()); else gmDel(VIEWER_KEY); };
  beat();
  setInterval(beat, VIEWER_BEAT_MS);
  document.addEventListener('visibilitychange', beat);
  window.addEventListener('pagehide', () => gmDel(VIEWER_KEY));

  gmOnChange(KEYS.outbox, pushOutbox);
  gmOnChange(KEYS.runs, pushRuns);
  gmOnChange(KEYS.status, pushStatus);
  send({ type: 'hello', version });
}
