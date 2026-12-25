/// <reference lib="esnext" />
// ---- Storage (config, the current account, the view): the localStorage keys and the try/catch helpers. The posts are in IndexedDB (db.ts) ----

export const PREFIX = 'twitter';
export { THEME_KEY } from '../theme';
export const CONFIG_KEY = `${PREFIX}-gs-config`;
export const FILTERS_KEY = `${PREFIX}-filters`;
export const CURRENT_KEY = `${PREFIX}-current`;
export const SCALE_KEY = `${PREFIX}-scale`;
/** Before 2026-12-24 the posts were in localStorage too: read once more only to move them (pending.ts, posts.ts). */
export const OLD_PENDING_KEY = `${PREFIX}-pending`;
export const OLD_POSTS_PREFIX = `${PREFIX}-posts-`;

export function lsGet(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
/** False when the browser did not take it: quota or private mode. */
export function lsSet(key: string, value: string): boolean {
  try { localStorage.setItem(key, value); return true; } catch { return false; }
}
export function lsRemove(key: string): void {
  try { localStorage.removeItem(key); } catch { /* blocked storage */ }
}
export function lsKeys(prefix: string): string[] {
  try { return Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) || '').filter((k) => k.startsWith(prefix)); } catch { return []; }
}
export function lsJson<T>(key: string, fallback: T): T {
  try { const raw = lsGet(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
}
