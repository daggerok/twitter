/// <reference lib="esnext" />
// Texts of the viewer: an error message, a date of the feed.

export const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e));
export const fmtDate = (iso: string): string => {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? new Date(t).toLocaleString(undefined, { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : iso || '—';
};
