/// <reference lib="esnext" />
// =========================================================================
// Sink: dedupes the posts of one run and stores them. Two ways out:
// - direct: when the viewer shared a fresh Google token (Tampermonkey storage, see bridge.ts and sheets-gm.ts)
//   each batch goes straight to the account's tab from x.com (append new rows, rewrite known ones)
// - outbox: otherwise, or when a direct write fails, the batch waits in `xsync.outbox`; the same userscript on
//   the viewer page hands it over (bridge.ts), the viewer writes it to Google Sheets and acks it
// Nothing leaves the browser except the Sheets API calls.
// =========================================================================
import { compareIds, newestIds, sameHandle, type Post, type ProfileTab } from '../../shared/post';
import { gmDel, gmGet, gmSet, KEYS, MAX_RUNS, newId, type Batch, type Run, type RunMode, type Status, type StopReason } from './gm';
import type { DirectWriter } from './sheets-gm';

export const FLUSH_EVERY_POSTS = 50;
export const FLUSH_EVERY_MS = 20_000;
export const MAX_OUTBOX_POSTS = 20_000; // keep the GM store bounded when the viewer is never opened

export class Sink {
  readonly posts = new Map<string, Post>();
  private pending: Post[] = [];
  private lastFlush = Date.now();
  newestId = '';
  oldestId = '';
  /** Set when the viewer shared a fresh Google token: batches go straight to the sheet, the outbox only on failure. */
  writer: DirectWriter | null = null;
  onWritten: (inserted: number, updated: number, error: string) => void = () => { /* badge */ };
  /** Writes run one after another; `done()` resolves when the last one has finished. */
  private chain: Promise<void> = Promise.resolve();

  constructor(readonly handle: string, readonly runId: string) {}

  done(): Promise<void> { return this.chain; }

  /** Add posts; returns how many ids were new to this run. */
  add(posts: Post[]): number {
    let fresh = 0;
    posts.forEach((p) => {
      if (!this.posts.has(p.id)) fresh += 1;
      this.posts.set(p.id, p);
      this.pending.push(p);
      if (!p.is_pinned) {
        if (!this.newestId || compareIds(p.id, this.newestId) > 0) this.newestId = p.id;
        if (!this.oldestId || compareIds(p.id, this.oldestId) < 0) this.oldestId = p.id;
      }
    });
    if (this.pending.length >= FLUSH_EVERY_POSTS || Date.now() - this.lastFlush > FLUSH_EVERY_MS) this.flush();
    return fresh;
  }

  /** Move the pending posts out: to the sheet when a writer is ready (the outbox on failure), else to the outbox. */
  flush(): void {
    this.lastFlush = Date.now();
    if (!this.pending.length) return;
    const byId = new Map<string, Post>();
    this.pending.forEach((p) => byId.set(p.id, p));
    this.pending = [];
    const batch: Batch = { id: newId('b'), handle: this.handle, run_id: this.runId, posts: Array.from(byId.values()), created_at: new Date().toISOString() };
    const w = this.writer;
    if (w && w.ready) {
      this.chain = this.chain.then(() => w.write(batch.posts)).then(
        (r) => this.onWritten(r.inserted, r.updated, ''),
        (e: unknown) => {
          this.onWritten(0, 0, e instanceof Error ? e.message : String(e));
          this.toOutbox(batch);
        },
      );
      return;
    }
    this.toOutbox(batch);
  }

  private toOutbox(batch: Batch): void {
    const outbox = gmGet<Batch[]>(KEYS.outbox, []);
    outbox.push(batch);
    let total = outbox.reduce((n, b) => n + b.posts.length, 0);
    while (total > MAX_OUTBOX_POSTS && outbox.length > 1) {
      const dropped = outbox.shift();
      total -= dropped ? dropped.posts.length : 0;
    }
    gmSet(KEYS.outbox, outbox);
  }
}

export function recordRun(run: Run): void {
  const runs = gmGet<Run[]>(KEYS.runs, []).filter((r) => r.run_id !== run.run_id);
  runs.push(run);
  while (runs.length > MAX_RUNS) runs.shift();
  gmSet(KEYS.runs, runs);
}

export function setStatus(s: Status): void {
  gmSet(KEYS.status, s);
}

/**
 * Where an incremental run on a profile tab stops ('' = nothing known: a full run).
 * - `viewer`: the per-tab ids the viewer computed from the sheet (below every empty row); it wins over this script's own
 *   memory `own`, which only knows how far its last run got. A tab the sheet has no rows of is never answered with
 *   another tab's id: the first ＋ on Replies of an account whose posts are stored must read the replies down to the end
 * - `unfinished`: the id an earlier run on this tab was heading for and did not reach (stopped, left the tab, failed,
 *   the browser tab closed; '0' for a read of the whole tab). The posts it did store are the newest ones, so without it
 *   the next run would stop on them and never read the rest
 */
export function pickFrontier(tab: ProfileTab, viewer: Partial<Record<ProfileTab, string>> | null | undefined, own: string, unfinished: string): string {
  const base = (viewer ? viewer[tab] : '') || own;
  if (!base) return '';
  return unfinished && compareIds(unfinished, base) < 0 ? unfinished : base;
}

/** The mark of a read with no frontier, which goes down to the end: '0' is below every post id. */
export const WHOLE_TAB = '0';

/** The id a read is heading for, what stays remembered while it has not got there. */
const headingFor = (mode: RunMode, frontier: string): string => (mode === 'incremental' && frontier ? frontier : WHOLE_TAB);

/**
 * What stays remembered after a run ('' = nothing): a read with a frontier is finished only by reaching it. X can end a
 * timeline early with no error card (a lost connection), so the end of the timeline finishes only a read of the whole tab.
 */
export function unfinishedAfter(mode: RunMode, stop: StopReason, frontier: string): string {
  const target = headingFor(mode, frontier);
  if (stop === 'caught_up' || (stop === 'end_of_timeline' && target === WHOLE_TAB)) return '';
  return target;
}

/**
 * The frontier of a run that reads the sheet itself (a Google token is shared): the tab's rows are the only truth, the
 * fidelity-accounts way ("a set whose tab is gone is written again"). An empty or deleted tab gives '' and so a full
 * run, whatever this script remembers from earlier runs; rows of another author (a leak of old versions) do not count.
 */
export function sheetFrontier(handle: string, tab: ProfileTab, rows: Post[], unfinished: string, now = Date.now()): string {
  return pickFrontier(tab, newestIds(rows.filter((p) => sameHandle(p.handle, handle)), now), '', unfinished);
}

/** The id an earlier run on this tab was heading for and did not reach ('' when none). */
export const unfinishedOf = (handle: string, tab: ProfileTab): string => gmGet<string>(KEYS.unfinished(handle, tab), '');

export function knownNewestId(handle: string, tab: ProfileTab): string {
  const meta = gmGet<{ newest?: Partial<Record<ProfileTab, string>> | null } | null>(KEYS.meta(handle), null);
  return pickFrontier(tab, meta && meta.newest, gmGet<string>(KEYS.seenTab(handle, tab), ''), gmGet<string>(KEYS.unfinished(handle, tab), ''));
}

/**
 * Before the first scroll: the id the run is heading for. Written at once, because a closed browser tab never reaches
 * `rememberRun` while the posts it already stored move the frontier up.
 */
export function markRun(handle: string, tab: ProfileTab, mode: RunMode, frontier: string): void {
  gmSet(KEYS.unfinished(handle, tab), headingFor(mode, frontier));
}

/** After a run: the newest id seen, and the frontier the run did not reach (see `unfinishedAfter`). */
export function rememberRun(handle: string, tab: ProfileTab, newestId: string, mode: RunMode, stop: StopReason, frontier: string): void {
  rememberNewestId(handle, tab, newestId);
  const left = unfinishedAfter(mode, stop, frontier);
  if (left) gmSet(KEYS.unfinished(handle, tab), left); else gmDel(KEYS.unfinished(handle, tab));
}

export function rememberNewestId(handle: string, tab: ProfileTab, id: string): void {
  if (!id) return;
  const own = gmGet<string>(KEYS.seenTab(handle, tab), '');
  if (!own || compareIds(id, own) > 0) gmSet(KEYS.seenTab(handle, tab), id);
}
