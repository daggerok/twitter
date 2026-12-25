/// <reference lib="esnext" />
// Posts of an account in this browser (a copy of its sheet tab) and the handle typed in the toolbar field.
import type { Post } from '../../shared/post';
import { db } from './db';
import { lsJson, lsKeys, lsRemove, OLD_POSTS_PREFIX } from './storage';

const keyOf = (handle: string): string => handle.toLowerCase();
const oldCopy = (key: string): Post[] | null => {
  const v = lsJson<unknown>(OLD_POSTS_PREFIX + key, null);
  return Array.isArray(v) ? (v as Post[]) : null;
};

/** The copies older versions left in localStorage go to IndexedDB one by one; a key is removed only once its posts are
 * committed there, a copy already there is newer and stays. Rejects when the browser does not take one. */
async function moveOldCopies(): Promise<void> {
  const keys = lsKeys(OLD_POSTS_PREFIX);
  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i].slice(OLD_POSTS_PREFIX.length);
    const old = oldCopy(key);
    if (old) await db().change<Post[]>('posts', key, (now) => now || old);
    lsRemove(keys[i]);
  }
}

/** Rejects when the browser cannot read the copy; [] = there is none. */
export async function loadCachedPosts(handle: string): Promise<Post[]> {
  try {
    await moveOldCopies();
    return await db().get<Post[]>('posts', keyOf(handle)) || [];
  } catch (e) {
    const old = oldCopy(keyOf(handle)); // could not be moved: still good to show
    if (old) return old;
    throw e;
  }
}

/** False when the browser did not take the copy. */
export async function cachePosts(handle: string, posts: Post[]): Promise<boolean> {
  try {
    await db().change<Post[]>('posts', keyOf(handle), () => posts);
    lsRemove(OLD_POSTS_PREFIX + keyOf(handle));
    return true;
  } catch { return false; }
}

export const cleanHandle = (s: string): string => s.trim().replace(/^@/, '').replace(/^https?:\/\/(x|twitter)\.com\//i, '').split(/[/?#]/)[0];
export const isHandle = (s: string): boolean => /^[A-Za-z0-9_]{1,15}$/.test(s);

/** The file name of a CSV or JSON export of the feed: x-<handle>-<yyyy-mm-dd>.<ext>. */
export const exportName = (handle: string, ext: string, now: Date): string => `x-${handle || 'feed'}-${now.toISOString().slice(0, 10)}.${ext}`;

/** Full size of a photo (X serves the large variant with name=large). */
export const fullSize = (url: string): string => (/^https:\/\/pbs\.twimg\.com\/media\//.test(url) && !/[?&]name=/.test(url) ? `${url}${url.includes('?') ? '&' : '?'}name=large` : url);
