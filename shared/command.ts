/// <reference lib="esnext" />
// copy of fidelity-accounts src/userscript/command.ts, adapted: shared by the viewer and the userscript; the command names
// the profile (`handle`) and its kind is `read`; it is kept as an object (Tampermonkey storage keeps values as they are);
// the gap is 10 minutes and kept per profile; the bridge answers whether it took the command and how long to wait
// =========================================================================
// ↻ in the viewer asks an open x.com tab of the profile to read it (owner 2026-11-28: "when I do refresh my fidelity site
// is also refreshing. should we also refresh twitter?", and "only on the ↻ button", at most once in 10 minutes per
// profile). The viewer page posts the ask, the script on that page stores the command in Tampermonkey storage, the
// x.com tab that shows the profile takes it and starts a normal read. A command is used once and only while fresh, so
// an old click never starts a read later. Pure rules; userscript/src/bridge.ts and main.ts call them, src/ui/App.tsx says
// the outcome. Automated collection is against X's terms: there is no other trigger and the gap is never shortened
// =========================================================================

export const COMMAND_KEY = 'xsync.command';
export const COMMAND_MAX_AGE_MS = 2 * 60_000;
/** Two reads asked from the viewer for one profile are at least this far apart. */
export const READ_GAP_MS = 10 * 60_000;
/** The viewer waits this long for a `running` status of the profile before it says no x.com tab took the ask. */
export const TAKE_WAIT_MS = 5_000;

export type Command = { at: number; handle: string; kind: 'read' };
/** The bridge's answer to an ask: taken into storage, or refused for `waitMs` more. */
export type CommandAnswer = { handle: string; accepted: boolean; waitMs: number };

/** The Tampermonkey key of the time an x.com tab last took a read command for this profile (any case of the handle). */
export const readAtKey = (handle: string): string => `xsync.readAt.${handle.toLowerCase()}`;

/** A handle as X allows it: 1 to 15 letters, digits or _. The bridge stores nothing else. */
export const isCommandHandle = (h: unknown): h is string => typeof h === 'string' && /^\w{1,15}$/.test(h);

/** A command worth acting on now: well formed, for a real handle, at most 2 minutes old. */
export function freshCommand(raw: unknown, now: number): Command | null {
  const c = raw as Partial<Command> | null;
  if (!c || typeof c !== 'object' || c.kind !== 'read' || typeof c.at !== 'number' || !isCommandHandle(c.handle)) return null;
  return now - c.at >= 0 && now - c.at < COMMAND_MAX_AGE_MS ? { at: c.at, handle: c.handle, kind: 'read' } : null;
}

/** How long until the next read of the profile may be asked: 0 now; a time ahead of the clock (it was set back) does not block. */
export const readWaitMs = (lastTakenAt: unknown, now: number): number =>
  typeof lastTakenAt !== 'number' || lastTakenAt > now ? 0 : Math.max(0, lastTakenAt + READ_GAP_MS - now);

/** A read of the profile may be asked now: READ_GAP_MS after the last one an x.com tab took. */
export const readAllowed = (lastTakenAt: unknown, now: number): boolean => readWaitMs(lastTakenAt, now) === 0;

/** A refusal in whole minutes for the log: read `ago` minutes ago, the next one in `left` (at least 1). */
export const refusedMinutes = (waitMs: number): { ago: number; left: number } => {
  const wait = Math.min(READ_GAP_MS, Math.max(0, waitMs));
  return { ago: Math.floor((READ_GAP_MS - wait) / 60_000), left: Math.max(1, Math.ceil(wait / 60_000)) };
};
