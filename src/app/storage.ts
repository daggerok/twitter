/// <reference lib="esnext" />
// ---- Storage (config, accounts, a copy of the posts; the view): the localStorage keys and the try/catch helpers ----

export const PREFIX = 'twitter';
export const THEME_KEY = `${PREFIX}-theme`;
export const CONFIG_KEY = `${PREFIX}-gs-config`;
export const FILTERS_KEY = `${PREFIX}-filters`;
export const CURRENT_KEY = `${PREFIX}-current`;
export const SCALE_KEY = `${PREFIX}-scale`;
export const postsKey = (handle: string) => `${PREFIX}-posts-${handle.toLowerCase()}`;

export function lsGet(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
export function lsSet(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { /* quota or private mode */ }
}
export function lsDel(key: string): void {
  try { localStorage.removeItem(key); } catch { /* ignore */ }
}
export function lsJson<T>(key: string, fallback: T): T {
  try { const raw = lsGet(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
}
