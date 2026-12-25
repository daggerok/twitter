/// <reference lib="esnext" />
// ---- feed (column filters and sorting, the youtube table) ----
import * as React from 'react';
import { useEffect, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from 'react';
import { createPortal } from 'react-dom';
import type { Post } from '../../shared/post';
import { COLS, EMPTY_TABLE, hasFilters, listAll, listState, MEDIA_KINDS, TYPE_KINDS, type ColKey, type MediaKind, type TableState, type TypeKind } from '../filters';
import { t } from '../app/i18n';
import { watchScrollFade } from '../app/scroll-fade';
import type { LightboxItem } from './Lightbox';
import { PostRow } from './PostRow';

export function Feed({ feed, posts, reading, busy, shown, table, setTable, scale, scaleSlider, setScaleSlider, visible, handle, sentinel, sentinelAt, setLightbox, toggleHidden }: {
  feed: Post[]; posts: Post[]; reading: boolean; busy: string; shown: number; table: TableState; setTable: Dispatch<SetStateAction<TableState>>;
  scale: number; scaleSlider: number; setScaleSlider: (v: number) => void; visible: Post[]; handle: string;
  sentinel: RefObject<HTMLTableRowElement | null>; sentinelAt: number; setLightbox: (l: { items: LightboxItem[]; index: number }) => void; toggleHidden: (post: Post) => Promise<void>;
}) {
  const setFilter = (c: ColKey, v: string) => setTable((t) => ({ ...t, filters: { ...t.filters, [c]: v } }));
  // the Type and Media dropdowns are fixed-positioned (the table wrapper would clip them); one is open at a time
  const [dd, setDd] = useState<{ col: 'type' | 'media'; x: number; y: number } | null>(null);
  const ddRef = useRef<HTMLDetailsElement>(null);
  // drawn into <body>: the table fades at its edges (scroll-fade.ts), and a mask cuts even a fixed box inside it
  const ddPanel = useRef<HTMLDivElement>(null);
  // a click anywhere else, or Escape, closes the open dropdown
  useEffect(() => {
    if (!dd) return undefined;
    const away = (e: MouseEvent) => { const el = ddRef.current; if (el && e.target instanceof Node && !el.contains(e.target) && !ddPanel.current?.contains(e.target)) el.open = false; };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && ddRef.current) ddRef.current.open = false; };
    document.addEventListener('mousedown', away, true);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away, true); document.removeEventListener('keydown', esc); };
  }, [dd]);
  const toggleMedia = (k: MediaKind) => setTable((t) => ({ ...t, media: t.media.includes(k) ? t.media.filter((x) => x !== k) : [...t.media, k] }));
  const toggleType = (k: TypeKind) => setTable((t) => ({ ...t, types: t.types.includes(k) ? t.types.filter((x) => x !== k) : [...t.types, k] }));
  const sortBy = (c: ColKey) => setTable((t) => ({ ...t, sort: { key: c, dir: t.sort.key === c && t.sort.dir === 'desc' ? 'asc' : 'desc' } }));
  return (
    <section className="card overflow-hidden shadow-lg feed flex-1 min-h-64 flex flex-col">
      <div className="panel-head">
        <div className="flex-1 basis-0 min-w-0 flex flex-wrap items-baseline gap-x-2">
          <h3 className="font-bold text-emerald-500" style={{ fontSize: `${Math.round(16 * scale)}px` }}>
            {feed.length} / {posts.length}
          </h3>
          {busy && <span className="text-[10px] text-slate-500 dark:text-slate-400 animate-pulse" data-busy>⏳ {busy}</span>}

        </div>
        {/* how many rows wait below the rendered page: in the middle of the header, between the count and the text size */}
        <div className="flex-none text-center text-xs text-slate-400 whitespace-nowrap">
          {feed.length > shown && <span data-more={feed.length - shown}>{t('{n} more below…', { n: feed.length - shown })}</span>}
        </div>
        <div className="flex-1 basis-0 flex items-center justify-end gap-3">
          {hasFilters(table) && <button className="btn sm" onClick={() => setTable((t) => ({ ...t, filters: { ...EMPTY_TABLE.filters }, media: [], types: [] }))} data-clear-filters>{t('Clear filters')}</button>}
          <span className="flex items-center gap-2">
            <span className="text-[10px] text-slate-500 dark:text-slate-400">A</span>
            <input type="range" min="0" max="100" value={scaleSlider} onChange={(e) => setScaleSlider(Number(e.target.value))} className="scale-slider w-20" title={t('Scale: {pct}%', { pct: Math.round(scale * 100) })} />
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">A</span>
          </span>
        </div>
      </div>
      <div className="flex-1 min-h-0 flex flex-col p-4 space-y-4">
      {(
        <div ref={watchScrollFade} className="flex-1 min-h-0 overflow-auto themed-scroll -mx-4">
          <table className="w-full text-left border-collapse" style={{ fontSize: `${Math.round(14 * scale)}px` }}>
            <thead>
              <tr className="text-slate-500 dark:text-slate-400">
                {([['datetime', t('Datetime'), 'w-44', t('e.g. 10/16/2022, 2022*15:00')], ['type', t('Type'), 'w-36', ''], ['media', t('Media'), 'w-44', ''], ['post', t('Post'), '', t('words in order: a*b, either: a|b')], ['stats', t('Stats'), 'w-44 hidden lg:table-cell', ''], ['url', t('URL'), 'w-24', t('part of the link, e.g. status/17 or x.com/name')], ['hidden', t('Hidden'), 'w-24', t('hidden or visible')]] as [string, string, string, string][]).map(([key, label, w, hint]) => {
                  const col = COLS.includes(key as ColKey) ? (key as ColKey) : null;
                  const active = col && table.sort.key === col;
                  return (
                    <th key={key} className={`px-4 align-top sticky top-0 ${dd && key === dd.col ? 'z-30' : 'z-20'} bg-white dark:bg-slate-800 shadow-[inset_0_-1px_0_#e2e8f0] dark:shadow-[inset_0_-1px_0_rgba(71,85,105,.6)] ${w}`} style={{ fontSize: `${Math.round(11 * scale)}px`, paddingTop: `${Math.round(10 * scale)}px`, paddingBottom: `${Math.round(10 * scale)}px` }}>
                      {col ? (
                        <button type="button" className={`flex items-center gap-1 font-semibold uppercase tracking-wider text-left transition-colors hover:text-emerald-500 ${active ? 'text-emerald-500' : ''}`} onClick={() => sortBy(col)} title={t('Sort by {column}', { column: label })} data-sort={active ? table.sort.dir : 'none'}>
                          {label} <span className="text-[10px]">{active ? (table.sort.dir === 'desc' ? '▼' : '▲') : '↕'}</span>
                        </button>
                      ) : <span className="font-semibold uppercase tracking-wider">{label}</span>}
                      {col && (
                        <div className="mt-1.5 flex items-center gap-1">
                          {col !== 'media' && col !== 'type' && <input className="filter-inp" placeholder={t('Filter…')} title={hint ? t('{hint}. AND: a*b or a&b (in order), OR: a|b, no quotes, spaces count', { hint }) : undefined} value={table.filters[col]} onChange={(e) => setFilter(col, e.target.value)} data-filter={col} />}
                          {(col === 'media' || col === 'type') && (() => {
                            const ticked: string[] = col === 'media' ? table.media : table.types;
                            const kinds: { key: string; label: string }[] = col === 'media' ? MEDIA_KINDS : TYPE_KINDS;
                            const toggle = (k: string) => (col === 'media' ? toggleMedia(k as MediaKind) : toggleType(k as TypeKind));
                            const pick = (keys: string[]) => setTable((t) => (col === 'media' ? { ...t, media: keys as MediaKind[] } : { ...t, types: keys as TypeKind[] }));
                            const { allDisabled, noneDisabled } = listState(kinds, ticked);
                            const help = col === 'media'
                              ? t('Media: tick what the post must have (Photo, Video, GIF, Media = any) or must not have (the ! twins); nothing ticked = every post')
                              : t('Type: tick the kinds to show (Post, Reply, Repost, Quote, Pinned) or to leave out (the ! twins); nothing ticked = every post');
                            const open = dd?.col === col;
                            return (
                              <details ref={open ? ddRef : undefined} className="setup block w-full" data-dd={col} {...{ [`data-${col}-dd`]: true }} onToggle={(e) => { const el = e.currentTarget; if (el.open) { document.querySelectorAll<HTMLDetailsElement>('details[data-dd]').forEach((o) => { if (o !== el) o.open = false; }); const r = el.getBoundingClientRect(); setDd({ col, x: r.left, y: r.bottom + 4 }); } else setDd((d) => (d?.col === col ? null : d)); }}>
                                <summary className={`filter-inp dd-sum ${ticked.length ? 'text-emerald-600 dark:text-emerald-400 border-emerald-400' : ''}`} title={help}>{ticked.length ? ticked.join(' ') : t('Filter…')} <span className="float-right">▾</span></summary>
                                {open && createPortal(<div ref={ddPanel} className="fixed z-50 card p-2 shadow-xl min-w-52 space-y-1 normal-case tracking-normal font-normal" style={{ left: dd.x, top: dd.y, fontSize: `${Math.round(12 * scale)}px` }}>
                                  {kinds.map((m) => (
                                    <label key={m.key} className="flex items-center gap-2 cursor-pointer whitespace-nowrap"><input type="checkbox" checked={ticked.includes(m.key)} onChange={() => toggle(m.key)} {...{ [`data-${col}-kind`]: m.key }} /> {t(m.label)}</label>
                                  ))}
                                  <div className="flex gap-1">
                                    <button type="button" className="btn sm flex-1 justify-center" onClick={() => pick(listAll(kinds))} disabled={allDisabled} data-list-all>{t('All')}</button>
                                    <button type="button" className="btn sm flex-1 justify-center" onClick={() => pick([])} disabled={noneDisabled} data-list-none>{t('None')}</button>
                                  </div>
                                </div>, document.body)}
                              </details>
                            );
                          })()}
                        </div>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/30">
              {visible.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400" data-empty>
                  {!handle ? t('Type an X profile link or @handle in the field above, then 👀 to read its posts on x.com (or Enter to show what the sheet already has).') : reading ? '' : posts.length ? t('Nothing matches these filters.') : t('No posts of @{handle} yet: press 👀, the profile opens on x.com and its badge reads the posts.', { handle })}
                </td></tr>
              )}
              {visible.map((p, i) => (
                <PostRow key={p.id} post={p} scale={scale} onOpenMedia={(items, index) => setLightbox({ items, index })} onToggleHidden={() => { void toggleHidden(p); }} sentinel={i === sentinelAt && feed.length > shown ? sentinel : undefined} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      </div>
    </section>
  );
}
