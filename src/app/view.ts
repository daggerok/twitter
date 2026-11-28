/// <reference lib="esnext" />
// The view kept across reloads: the text size slider and the table state (column filters, sort, Media and Type ticks).
import { COLS, EMPTY_TABLE, MEDIA_KINDS, TYPE_KINDS, type MediaKind, type TableState, type TypeKind } from '../filters';

export const PAGE_SIZE = 50;
export const DEFAULT_SCALE_SLIDER = 50;
export const sliderToScale = (v: number): number => 0.7 + (v / 100) * 0.8;

/** The stored slider value (0 to 100), the default when nothing or no number is stored. */
export const scaleFrom = (raw: string | null): number => { const n = Number(raw); return Number.isFinite(n) && raw !== null ? Math.min(100, Math.max(0, n)) : DEFAULT_SCALE_SLIDER; };

/** The stored table state with every unknown column, sort or kind dropped. */
export function tableFrom(t: Partial<TableState>): TableState {
  const filters = { ...EMPTY_TABLE.filters };
  COLS.forEach((c) => { const v = t.filters && typeof t.filters[c] === 'string' ? t.filters[c] : ''; filters[c] = v; });
  const sort = t.sort && COLS.includes(t.sort.key) && (t.sort.dir === 'asc' || t.sort.dir === 'desc') ? t.sort : EMPTY_TABLE.sort;
  const media = Array.isArray(t.media) ? t.media.filter((k): k is MediaKind => MEDIA_KINDS.some((m) => m.key === k)) : [];
  const types = Array.isArray(t.types) ? t.types.filter((k): k is TypeKind => TYPE_KINDS.some((m) => m.key === k)) : [];
  return { filters, sort, media, types };
}
