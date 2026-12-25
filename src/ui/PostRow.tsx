/// <reference lib="esnext" />
// ---- Post card ------------------------------------------------------------------------------------
import * as React from 'react';
import { useMemo, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { Post } from '../../shared/post';
import { locale, t } from '../app/i18n';
import { formatCount, linkify, youtubeLinks } from '../filters';
import { YouTubeLogo } from './icons';
import type { LightboxItem } from './Lightbox';
import { MediaInline } from './MediaInline';
import { useHoverPreview } from './useHoverPreview';

const MEDIA_ICON: Record<string, string> = { photo: '📷', video: '🎬', gif: '🎞' }; // 🎞 film frames: a moving picture, the gif
// the badge word and its help in the language in use (functions: t() reads the language when a row draws)
const typeWord = (): Record<string, string> => ({ post: t('post'), reply: t('reply'), repost: t('repost'), quote: t('quote') });
const typeHelp = (): Record<string, string> => ({
  post: t('post: the account wrote it'),
  reply: t('reply: an answer under someone else\'s post'),
  repost: t('repost: someone else\'s post shared as is (a retweet)'),
  quote: t('quote: someone else\'s post with the account\'s own words on top'),
});

/** One post as a table row, the youtube inventory look: date, type, text, stats, Open, the crossed eye. */
export function PostRow({ post: p, scale, onOpenMedia, onToggleHidden, sentinel }: { post: Post; scale: number; onOpenMedia: (items: LightboxItem[], index: number) => void; onToggleHidden: () => void; sentinel?: RefObject<HTMLTableRowElement | null> }) {
  // a reply: X hides the leading @mentions in its UI, so does the feed; the other person's words go above as a quote
  const shownText = p.type === 'reply' ? p.text.replace(/^(@\w+\s*)+/, '') : p.text;
  const parts = useMemo(() => linkify(shownText), [shownText]);
  const preview = useHoverPreview();
  const py = `${Math.round(10 * scale)}px`;
  const small = `${Math.round(11 * scale)}px`;
  const ms = Date.parse(p.created_at);
  const d = Number.isFinite(ms) ? new Date(ms) : null;
  const date = d ? d.toLocaleDateString(locale(), { year: 'numeric', month: '2-digit', day: '2-digit' }) : p.created_at || '—';
  const time = d ? d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }) : '';
  const media = new Map<string, number>();
  p.media.forEach((m) => media.set(m.type, (media.get(m.type) || 0) + 1));
  const yt = youtubeLinks(p);
  const items: LightboxItem[] = [...p.media.map((m) => ({ kind: m.type, url: m.url })), ...yt.map((url) => ({ kind: 'youtube' as const, url }))];
  const firstOf = (kind: string) => Math.max(0, items.findIndex((it) => it.kind === kind));
  // nothing to read (media only): the row is dimmed like a hidden one, the media badge says what is there, a second on it previews
  const mediaOnly = !p.text && p.media.length > 0;
  const dim = p.hidden || mediaOnly;
  const rowClass = p.hidden ? 'opacity-40' : dim ? 'opacity-60' : '';
  const context = p.type === 'repost' && p.reposted_handle ? t('↻ repost of @{handle}', { handle: p.reposted_handle }) : p.type === 'reply' && p.in_reply_to_handle ? t('↩ to @{handle}', { handle: p.in_reply_to_handle }) : p.type === 'quote' && p.quoted_id ? t('❝ quotes a post') : '';
  return (
    <tr ref={sentinel} className={`post transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/20 group ${rowClass}`} data-hidden={p.hidden ? '1' : '0'} data-dim={dim ? '1' : '0'} data-sentinel={sentinel ? '1' : undefined}>
      <td className="px-4 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap align-top" style={{ paddingTop: py, paddingBottom: py }} title={p.created_at}>
        <span className="hidden 2xl:inline">{date}, {time}</span>
        <span className="block 2xl:hidden leading-tight"><span className="block">{date}</span><span className="block">{time}</span></span>
      </td>
      <td className="px-4 whitespace-nowrap align-top" style={{ paddingTop: py, paddingBottom: py }}>
        <span className={`badge ${p.type}`} title={typeHelp()[p.type]}>{typeWord()[p.type] ?? p.type}</span>
        {p.is_pinned && <span className="badge pinned ml-1" title={t('Pinned to the top of the profile')}>{t('pinned')}</span>}
      </td>
      <td className="px-4 whitespace-nowrap align-top" style={{ paddingTop: py, paddingBottom: py }}>
        {items.length > 0 ? (
          <span className="media-badge text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-2" style={{ fontSize: small }} onMouseEnter={preview.enter} onMouseLeave={preview.leave} title={t('Click to open full size; rest the mouse a second for a preview')}>
            {Array.from(media.entries()).map(([k, n]) => <button key={k} type="button" onClick={() => onOpenMedia(items, firstOf(k))} data-open-media={k}>{MEDIA_ICON[k] || k}{n > 1 ? ` ×${n}` : ''}</button>)}
            {yt.length > 0 && <button type="button" onClick={() => onOpenMedia(items, firstOf('youtube'))} data-open-media="youtube" title={yt.length > 1 ? t('YouTube videos ({count}): click to play', { count: yt.length }) : t('YouTube video: click to play')}><YouTubeLogo />{yt.length > 1 ? ` ×${yt.length}` : ''}</button>}
          </span>
        ) : <span className="text-slate-300 dark:text-slate-600" style={{ fontSize: small }}>—</span>}
        {/* drawn into <body>: a mask of the scrolling table (scroll-fade.ts) cuts even a fixed box inside it */}
        {preview.at && p.media.length > 0 && createPortal(
          <div className="media-preview fixed z-[2147483000] card p-2 shadow-2xl" style={{ left: Math.min(preview.at.x + 16, window.innerWidth - 380), top: Math.min(preview.at.y + 16, window.innerHeight - 300), width: 360, maxWidth: 'calc(100vw - 32px)' }} onMouseLeave={preview.leave}>
            <MediaInline media={p.media} scale={Math.min(scale, 1)} className="" />
          </div>, document.body,
        )}
      </td>
      <td className="px-4 align-top" style={{ paddingTop: py, paddingBottom: py }}>
        {(context || p.type === 'repost') && <div className="text-slate-500 dark:text-slate-400" style={{ fontSize: small }}>{context}{p.type === 'repost' && p.author_name ? ` · ${p.author_name}` : ''}</div>}
        {p.type === 'reply' && p.in_reply_to_text && (
          <blockquote className="reply-quote border-l-2 border-slate-300 dark:border-slate-600 pl-2 mb-1 text-slate-500 dark:text-slate-400 whitespace-pre-wrap leading-snug" style={{ fontSize: small }} title={t('What @{handle} wrote', { handle: p.in_reply_to_handle })}>@{p.in_reply_to_handle}: {p.in_reply_to_text}</blockquote>
        )}
        <div className="post-text leading-snug">
          {parts.map((x, i) => (x.kind === 'link' ? <a key={i} href={x.value} target="_blank" rel="noreferrer">{x.value}</a> : <span key={i}>{x.value}</span>))}
          {!p.text && <span className="text-slate-400 cursor-help" onMouseEnter={mediaOnly ? preview.enter : undefined} onMouseLeave={preview.leave}>{mediaOnly ? t('(media only, see the Media column)') : t('(no text)')}</span>}
        </div>
      </td>
      <td className="px-4 whitespace-nowrap align-top text-slate-500 dark:text-slate-400 hidden lg:table-cell" style={{ paddingTop: py, paddingBottom: py, fontSize: small }}>
        <span title={t('replies')}>💬 {formatCount(p.replies)}</span> <span title={t('reposts')}>🔁 {formatCount(p.reposts)}</span> <span title={t('likes')}>❤ {formatCount(p.likes)}</span>
        {p.views > 0 && <> <span title={t('views')}>👁 {formatCount(p.views)}</span></>}
        {p.bookmarks > 0 && <> <span title={t('bookmarks')}>🔖 {formatCount(p.bookmarks)}</span></>}
      </td>
      <td className="px-4 whitespace-nowrap align-top" style={{ paddingTop: py, paddingBottom: py }}>
        <a className="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline" href={p.url} target="_blank" rel="noreferrer">{t('Open ↗')}</a>
      </td>
      <td className="px-4 whitespace-nowrap align-top text-right" style={{ paddingTop: py, paddingBottom: py }}>
        <button type="button" className="ib" title={p.hidden ? t('Show this post again') : t('Hide this post (noise, not important)')} onClick={onToggleHidden}>{p.hidden ? '👁' : '🙈'}</button>
      </td>
    </tr>
  );
}
