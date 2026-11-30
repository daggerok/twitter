/// <reference lib="esnext" />
// Page side of the postMessage bridge to the userscript (see userscript/src/bridge.ts for the protocol).
import { isCommandHandle, type CommandAnswer } from '../shared/command';
import { freshNotice, type Notice } from '../shared/notice';
import type { Post, ProfileTab } from '../shared/post';
import { freshWritten, type Written } from '../shared/written';

export type Batch = { id: string; handle: string; run_id: string; posts: Post[]; created_at: string };
export type Run = {
  run_id: string; handle: string; started_at: string; finished_at: string; mode: string;
  posts_seen: number; posts_new: number; stop_reason: string; userscript_version: string; source: string; stored_in_sheet?: number;
};
export type Status = { state: string; handle: string; mode: string; seen: number; fresh: number; started_at: string; message: string; stop_reason: string } | null;

export type BridgeEvents = {
  hello: (version: string) => void;
  outbox: (batches: Batch[]) => void;
  runs: (runs: Run[]) => void;
  status: (status: Status) => void;
  notify: (on: boolean) => void;        // the 🔔 switch as the userscript keeps it
  watch: (handle: string) => void;      // the profile 👀 Watch is on for ('' = Watch is off)
  notice: (notice: Notice) => void;     // a run just ended or a write failed (only while 🔔 is on)
  written: (written: Written) => void;  // the userscript just wrote rows to a tab from x.com
  command: (answer: CommandAnswer) => void; // the ask of ↻ was stored for the x.com tab, or refused for the 10 minute gap
};

const post = (msg: Record<string, unknown>): void => window.postMessage({ source: 'xsync-page', ...msg }, location.origin);

export function connectBridge(on: BridgeEvents): () => void {
  const listener = (event: MessageEvent) => {
    if (event.origin !== location.origin) return;
    const d = event.data as { source?: string; type?: string; version?: string; batches?: Batch[]; runs?: Run[]; status?: Status; on?: boolean; notice?: unknown; written?: unknown; handle?: unknown; accepted?: unknown; waitMs?: unknown } | null;
    if (!d || d.source !== 'xsync-script') return;
    if (d.type === 'hello') on.hello(typeof d.version === 'string' ? d.version : '?');
    else if (d.type === 'outbox') on.outbox(Array.isArray(d.batches) ? d.batches : []);
    else if (d.type === 'runs') on.runs(Array.isArray(d.runs) ? d.runs : []);
    else if (d.type === 'status') on.status(d.status || null);
    else if (d.type === 'notify') on.notify(d.on === true);
    else if (d.type === 'watch') on.watch(typeof (d as { handle?: unknown }).handle === 'string' ? (d as { handle: string }).handle : '');
    else if (d.type === 'notice') { const n = freshNotice(d.notice, Date.now()); if (n) on.notice(n); }
    else if (d.type === 'written') { const w = freshWritten(d.written, Date.now()); if (w) on.written(w); }
    else if (d.type === 'command' && isCommandHandle(d.handle)) on.command({ handle: d.handle, accepted: d.accepted === true, waitMs: Math.max(0, Number(d.waitMs) || 0) });
  };
  window.addEventListener('message', listener);
  post({ type: 'hello' });
  return () => window.removeEventListener('message', listener);
}

/** Turn the userscript's notifications on or off (it answers with `notify`). */
/** End the Watch (the userscript answers with `watch`). */
export const stopWatch = (): void => post({ type: 'watch-off' });
export const setNotify = (on: boolean): void => post({ type: 'notify', on });
/** ↻: ask an open x.com tab of the profile to read it (shared/command.ts); the script answers with `command`. */
export const askRead = (handle: string): void => post({ type: 'command', kind: 'read', handle });
export const ackBatches = (ids: string[]): void => post({ type: 'ack', ids });
/** The newest complete stored id per profile tab (`newest`), and the overall one as `newestId` for older userscripts. */
export const sendMeta = (handle: string, newest: Record<ProfileTab, string>, count: number): void => post({ type: 'meta', handle, newestId: newest.all, newest, count });
