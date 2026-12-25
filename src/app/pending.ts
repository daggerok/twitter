/// <reference lib="esnext" />
// =========================================================================
// What the owner did in the viewer that the sheet does not have yet: posts imported and 🙈 marks set without a Google
// connection (or whose write failed). Kept apart from the copy of the posts (src/app/posts.ts), because that copy is
// replaced by the rows of the tab on connect; merging the whole copy into the tab instead would bring back the rows of a
// tab the owner deleted by hand. Written to the sheet on connect and on ↻ (flushPending), then forgotten.
// =========================================================================
import { mergePosts, type Post } from '../../shared/post';
import { lsJson, lsSet, PENDING_KEY } from './storage';

export type Pending = { handle: string; posts: Post[]; hidden: Record<string, boolean> };
type Store = Record<string, Pending>; // by lowercase handle

const read = (): Store => {
  const v = lsJson<unknown>(PENDING_KEY, {});
  return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Store) : {};
};

function change(handle: string, edit: (p: Pending) => Pending): boolean {
  const all = read();
  const key = handle.toLowerCase();
  const next = edit(all[key] || { handle, posts: [], hidden: {} });
  if (next.posts.length || Object.keys(next.hidden).length) all[key] = next;
  else delete all[key];
  return lsSet(PENDING_KEY, JSON.stringify(all));
}

export const pendingOf = (handle: string): Pending | null => read()[handle.toLowerCase()] || null;
export const pendingHandles = (): string[] => Object.values(read()).map((p) => p.handle);

/** Imported posts that wait for the sheet; false when the browser has no room for them. */
export const keepPosts = (handle: string, posts: Post[]): boolean =>
  change(handle, (p) => ({ ...p, posts: mergePosts(p.posts, posts).posts }));

/** A 🙈 mark (or its removal) that waits for the sheet; false when the browser has no room for it. */
export const keepHidden = (handle: string, id: string, hidden: boolean): boolean =>
  change(handle, (p) => ({ ...p, hidden: { ...p.hidden, [id]: hidden } }));

export const dropPosts = (handle: string, stored: Post[]): void => {
  const ids = new Set(stored.map((p) => p.id));
  change(handle, (p) => ({ ...p, posts: p.posts.filter((x) => !ids.has(x.id)) }));
};

/** Marks that are in the sheet now; one changed again meanwhile keeps waiting. */
export const dropHidden = (handle: string, stored: Record<string, boolean>): void => {
  change(handle, (p) => ({ ...p, hidden: Object.fromEntries(Object.entries(p.hidden).filter(([id, v]) => stored[id] !== v)) }));
};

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
  const p = pendingOf(handle);
  if (!p) return true;
  if (p.posts.length) {
    if (!await to.store(p.handle, p.posts)) return false;
    dropPosts(handle, p.posts);
  }
  if (Object.keys(p.hidden).length) {
    if (!await to.hide(p.handle, p.hidden)) return false;
    dropHidden(handle, p.hidden);
  }
  return true;
}
