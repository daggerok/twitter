/// <reference lib="esnext" />
// Posts of an account in this browser (a copy of its sheet tab) and the handle typed in the toolbar field.
import type { Post } from '../../shared/post';
import { lsJson, lsSet, postsKey } from './storage';

export const loadCachedPosts = (handle: string): Post[] => lsJson<Post[]>(postsKey(handle), []);
export const cachePosts = (handle: string, posts: Post[]): void => { lsSet(postsKey(handle), JSON.stringify(posts)); };

export const cleanHandle = (s: string): string => s.trim().replace(/^@/, '').replace(/^https?:\/\/(x|twitter)\.com\//i, '').split(/[/?#]/)[0];
export const isHandle = (s: string): boolean => /^[A-Za-z0-9_]{1,15}$/.test(s);

/** The file name of a CSV or JSON export of the feed: x-<handle>-<yyyy-mm-dd>.<ext>. */
export const exportName = (handle: string, ext: string, now: Date): string => `x-${handle || 'feed'}-${now.toISOString().slice(0, 10)}.${ext}`;

/** Full size of a photo (X serves the large variant with name=large). */
export const fullSize = (url: string): string => (/^https:\/\/pbs\.twimg\.com\/media\//.test(url) && !/[?&]name=/.test(url) ? `${url}${url.includes('?') ? '&' : '?'}name=large` : url);
