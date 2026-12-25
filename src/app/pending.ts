/// <reference lib="esnext" />
// =========================================================================
// What the owner did in the viewer that the sheet does not have yet: posts imported and 🙈 marks set without a Google
// connection (or whose write failed). Kept apart from the copy of the posts (src/app/posts.ts), because that copy is
// replaced by the rows of the tab on connect; merging the whole copy into the tab instead would bring back the rows of a
// tab the owner deleted by hand. Written to the sheet on connect and on ↻ (flushPending), then forgotten.
// =========================================================================
import { mergePosts, type Post } from '../../shared/post';
import { db } from './db';
import { lsJson, lsRemove, OLD_PENDING_KEY } from './storage';

export type Pending = { handle: string; posts: Post[]; hidden: Record<string, boolean> };

const edited = (handle: string, edit: (p: Pending) => Pending) => (old: Pending | undefined): Pending | undefined => {
  const next = edit(old || { handle, posts: [], hidden: {} });
  return next.posts.length || Object.keys(next.hidden).length ? next : undefined;
};

/** What an older version left waiting in localStorage goes to IndexedDB, under what waits there already; the key is
 * removed only once everything is committed. Rejects when the browser does not take it: it then waits where it is. */
async function moveOldPending(): Promise<void> {
  const old = lsJson<unknown>(OLD_PENDING_KEY, null);
  const waiting = typeof old === 'object' && old !== null && !Array.isArray(old) ? Object.values(old as Record<string, Pending>) : [];
  for (let i = 0; i < waiting.length; i += 1) {
    const { handle, posts, hidden } = waiting[i];
    await db().change<Pending>('pending', handle.toLowerCase(), edited(handle, (p) => ({ ...p, posts: mergePosts(posts, p.posts).posts, hidden: { ...hidden, ...p.hidden } })));
  }
  lsRemove(OLD_PENDING_KEY);
}
let moving: Promise<void> | null = null; // one move at a time: a second one could bring back what was just written to the sheet
const moved = (): Promise<void> => {
  moving = moving || moveOldPending().finally(() => { moving = null; });
  return moving;
};

/** False when the browser did not take it. */
async function change(handle: string, edit: (p: Pending) => Pending): Promise<boolean> {
  try {
    await moved();
    await db().change<Pending>('pending', handle.toLowerCase(), edited(handle, edit));
    return true;
  } catch { return false; }
}

export async function pendingOf(handle: string): Promise<Pending | null> {
  try { await moved(); return await db().get<Pending>('pending', handle.toLowerCase()) || null; } catch { return null; }
}
export async function pendingHandles(): Promise<string[]> {
  try { await moved(); return (await db().all<Pending>('pending')).map((p) => p.handle); } catch { return []; }
}

/** Imported posts that wait for the sheet; false when the browser has no room for them. */
export const keepPosts = (handle: string, posts: Post[]): Promise<boolean> =>
  change(handle, (p) => ({ ...p, posts: mergePosts(p.posts, posts).posts }));

/** A 🙈 mark (or its removal) that waits for the sheet; false when the browser has no room for it. */
export const keepHidden = (handle: string, id: string, hidden: boolean): Promise<boolean> =>
  change(handle, (p) => ({ ...p, hidden: { ...p.hidden, [id]: hidden } }));

export const dropPosts = (handle: string, stored: Post[]): Promise<boolean> => {
  const ids = new Set(stored.map((p) => p.id));
  return change(handle, (p) => ({ ...p, posts: p.posts.filter((x) => !ids.has(x.id)) }));
};

/** Marks that are in the sheet now; one changed again meanwhile keeps waiting. */
export const dropHidden = (handle: string, stored: Record<string, boolean>): Promise<boolean> =>
  change(handle, (p) => ({ ...p, hidden: Object.fromEntries(Object.entries(p.hidden).filter(([id, v]) => stored[id] !== v)) }));

/** The rows of the tab as the owner should see them: with what still waits for the sheet. */
export function withPending(rows: Post[], pending: Pending | null): Post[] {
  if (!pending) return rows;
  const list = pending.posts.length ? mergePosts(rows, pending.posts).posts : rows;
  return list.map((p) => (pending.hidden[p.id] === undefined || pending.hidden[p.id] === p.hidden ? p : { ...p, hidden: pending.hidden[p.id] }));
}

export type PendingWriter = {
  store: (handle: string, posts: Post[]) => Promise<boolean>;
  hide: (handle: string, marks: Record<string, boolean>) => Promise<boolean>;
};

/** Posts first, then the marks (one may be on a post just stored); what fails stays for the next time. True when nothing waits. */
export async function flushPending(handle: string, to: PendingWriter): Promise<boolean> {
  const p = await pendingOf(handle);
  if (!p) return true;
  if (p.posts.length) {
    if (!await to.store(p.handle, p.posts)) return false;
    await dropPosts(handle, p.posts);
  }
  if (Object.keys(p.hidden).length) {
    if (!await to.hide(p.handle, p.hidden)) return false;
    await dropHidden(handle, p.hidden);
  }
  return true;
}
