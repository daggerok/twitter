/// <reference lib="esnext" />
// Texts of the viewer: an error message, a date of the feed.

export const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e));
/** `locale`: undefined = the browser's own (the column filter and English); the debug console passes the language's */
export const fmtDate = (iso: string, locale?: string): string => {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? new Date(t).toLocaleString(locale, { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : iso || '—';
};
