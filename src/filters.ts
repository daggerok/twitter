/// <reference lib="esnext" />
// Pure helpers of the viewer: the column filters and sorting of the table (the youtube syntax), CSV export, the JSON
// import of the userscript, link splitting.
import { byNewest, isPostType, POST_HEADERS, POST_TYPES, toRow, type Post, type PostType } from '../shared/post';

export type ColKey = 'datetime' | 'type' | 'media' | 'post' | 'stats' | 'url' | 'hidden';
export const COLS: ColKey[] = ['datetime', 'type', 'media', 'post', 'stats', 'url', 'hidden'];
export type SortDir = 'asc' | 'desc';
export type MediaKind = 'photo' | 'video' | 'gif' | 'media' | '!photo' | '!video' | '!gif' | '!media';
/** The dropdown: a kind ticked = the post has it, its `!` twin ticked = the post has not. Positives are OR-ed, negatives are AND-ed. */
export const MEDIA_KINDS: { key: MediaKind; label: string }[] = [
  { key: 'photo', label: '📷 Photo' }, { key: '!photo', label: '📷 !Photo (no photo)' },
  { key: 'video', label: '🎬 Video' }, { key: '!video', label: '🎬 !Video (no video)' },
  { key: 'gif', label: '🎞 GIF' }, { key: '!gif', label: '🎞 !GIF (no gif)' },
  { key: 'media', label: '🖼 Media (any)' }, { key: '!media', label: '🖼 !Media (text only)' },
];
/** The Type dropdown: every post type plus pinned, each with its `!` twin; the same OR / AND rule as the media kinds. */
export type TypeKind = PostType | 'pinned' | `!${PostType}` | '!pinned';
const TYPE_LABEL: Record<PostType | 'pinned', string> = { post: '📝 Post', reply: '↩ Reply', repost: '🔁 Repost', quote: '💬 Quote', pinned: '📌 Pinned' };
export const TYPE_KINDS: { key: TypeKind; label: string }[] = ([...POST_TYPES, 'pinned'] as (PostType | 'pinned')[]).flatMap((k) => [
  { key: k, label: TYPE_LABEL[k] },
  { key: `!${k}` as TypeKind, label: `${TYPE_LABEL[k].split(' ')[0]} !${TYPE_LABEL[k].split(' ')[1]} (not ${k})` },
]);
/** media and types: the ticked entries of the dropdowns, [] = every post */
export type TableState = { filters: Record<ColKey, string>; sort: { key: ColKey; dir: SortDir }; media: MediaKind[]; types: TypeKind[] };
export const EMPTY_TABLE: TableState = { filters: { datetime: '', type: '', media: '', post: '', stats: '', url: '', hidden: '' }, sort: { key: 'datetime', dir: 'desc' }, media: [], types: [] };

const hasKind = (p: Post, kind: string): boolean => (kind === 'media' ? p.media.length > 0 : p.media.some((m) => m.type === kind));
const hasType = (p: Post, kind: string): boolean => (kind === 'pinned' ? p.is_pinned : p.type === kind);

/** The All and None buttons of a dropdown: All ticks every positive option and no `!` twin (a value with its negation matches nothing), None ticks nothing. */
export function listAll(options: { key: string }[]): string[] { return options.map((o) => o.key).filter((k) => !k.startsWith('!')); }
export function listState(options: { key: string }[], ticked: string[]): { allDisabled: boolean; noneDisabled: boolean } {
  const all = listAll(options);
  return { allDisabled: ticked.length === all.length && all.every((k) => ticked.includes(k)), noneDisabled: ticked.length === 0 };
}

/** Ticked kinds against a post: positives are OR-ed, `!` negatives are AND-ed, nothing ticked matches. */
function matchKinds(kinds: string[], has: (kind: string) => boolean): boolean {
  if (!kinds.length) return true;
  const positives = kinds.filter((k) => !k.startsWith('!'));
  const negatives = kinds.filter((k) => k.startsWith('!')).map((k) => k.slice(1));
  if (positives.length && !positives.some(has)) return false;
  return negatives.every((k) => !has(k));
}

export const matchMedia = (p: Post, kinds: MediaKind[]): boolean => matchKinds(kinds, (k) => hasKind(p, k));
export const matchType = (p: Post, kinds: TypeKind[]): boolean => matchKinds(kinds, (k) => hasType(p, k));

const MEDIA_WORD: Record<string, string> = { photo: '📷 photo', video: '🎬 video', gif: 'gif' };

/** The video id of a YouTube link (watch?v=, youtu.be, shorts, live, embed), else null. */
export function youtubeId(url: string): string | null {
  const m = /^https?:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i.exec(url);
  return m ? m[1] : null;
}
export const youtubeLinks = (p: Post): string[] => p.links.filter((l) => youtubeId(l) !== null);

/** What each column's filter sees for a post, lower case (the text a filter is matched against). */
export function columnText(p: Post, col: ColKey, fmtDate: (iso: string) => string): string {
  switch (col) {
    case 'datetime': return fmtDate(p.created_at).toLowerCase();
    case 'type': return [p.type, p.is_pinned ? 'pinned' : ''].filter(Boolean).join(' ').toLowerCase();
    case 'media': return [...p.media.map((m) => MEDIA_WORD[m.type] || m.type), youtubeLinks(p).length ? '▶ youtube' : '', p.media.length || youtubeLinks(p).length ? 'media' : 'text only'].filter(Boolean).join(' ').toLowerCase();
    case 'post': return [p.text, p.in_reply_to_text, p.type === 'repost' ? `repost of @${p.reposted_handle}` : '', p.type === 'reply' ? `to @${p.in_reply_to_handle}` : '', p.author_name, `@${p.handle}`, p.links.join(' ')].filter(Boolean).join(' ').toLowerCase();
    case 'stats': return `replies ${p.replies} reposts ${p.reposts} likes ${p.likes} views ${p.views} bookmarks ${p.bookmarks}`;
    case 'url': return p.url.toLowerCase();
    case 'hidden': return p.hidden ? 'hidden' : 'visible';
    default: return '';
  }
}

/**
 * The youtube filter syntax, case-insensitive: `a*b` or `a&b` = a then b in order (any text between, no overlap),
 * `a|b` = either, AND binds tighter than OR, spaces are literal, empty operands are ignored, an empty or
 * operators-only query matches everything.
 */
export function matchFilter(text: string, query: string): boolean {
  const q = query.toLowerCase();
  const alternatives = q.split('|').map((alt) => alt.split(/[*&]/).filter((t) => t.length > 0)).filter((terms) => terms.length > 0);
  if (!alternatives.length) return true;
  const hay = text.toLowerCase();
  return alternatives.some((terms) => {
    let from = 0;
    for (const term of terms) {
      const i = hay.indexOf(term, from);
      if (i === -1) return false;
      from = i + term.length;
    }
    return true;
  });
}

const sortValue = (p: Post, key: ColKey, fmtDate: (iso: string) => string): string | number => {
  switch (key) {
    case 'datetime': return p.created_at;
    case 'type': return `${p.type} ${p.is_pinned ? '0' : '1'}`;
    case 'media': return p.media.length + youtubeLinks(p).length;
    case 'post': return p.text.toLowerCase();
    case 'stats': return p.likes;
    case 'url': return p.url.toLowerCase();
    case 'hidden': return p.hidden ? 1 : 0;
    default: return fmtDate(p.created_at);
  }
};

/** Filter every column, then sort (ties by newest). */
export function applyTable(posts: Post[], s: TableState, fmtDate: (iso: string) => string): Post[] {
  const active = COLS.filter((c) => s.filters[c].trim() !== '');
  const out = posts.filter((p) => matchMedia(p, s.media) && matchType(p, s.types) && active.every((c) => matchFilter(columnText(p, c, fmtDate), s.filters[c])));
  const dir = s.sort.dir === 'asc' ? 1 : -1;
  return out.sort((a, b) => {
    const x = sortValue(a, s.sort.key, fmtDate);
    const y = sortValue(b, s.sort.key, fmtDate);
    if (x < y) return -dir;
    if (x > y) return dir;
    return byNewest(a, b);
  });
}

export const hasFilters = (s: TableState): boolean => s.media.length > 0 || s.types.length > 0 || COLS.some((c) => s.filters[c].trim() !== '');

// a spreadsheet program runs a cell that starts with = + - @ as a formula, and the text of a repost is a stranger's
const csvCell = (raw: string): string => {
  const v = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
};

export function toCsv(posts: Post[]): string {
  const lines = [Array.from(POST_HEADERS).join(',')];
  posts.forEach((p) => lines.push(toRow(p).map(csvCell).join(',')));
  return lines.join('\r\n') + '\r\n';
}

/** Posts of a JSON file downloaded from the userscript badge (`{ posts: [...] }`) or a bare array. */
export function postsFromJson(text: string): Post[] {
  let v: unknown;
  try { v = JSON.parse(text); } catch { throw new Error('Not a JSON file'); }
  const list = Array.isArray(v) ? v : (v as { posts?: unknown })?.posts;
  if (!Array.isArray(list)) throw new Error('No "posts" array in the file');
  const out: Post[] = [];
  list.forEach((x) => {
    if (typeof x !== 'object' || x === null) return;
    const p = x as Partial<Post>;
    if (typeof p.id !== 'string' || !p.id || typeof p.handle !== 'string') return;
    out.push({
      id: p.id,
      handle: p.handle,
      author_name: typeof p.author_name === 'string' ? p.author_name : '',
      created_at: typeof p.created_at === 'string' ? p.created_at : '',
      type: typeof p.type === 'string' && isPostType(p.type) ? p.type : 'post',
      text: typeof p.text === 'string' ? p.text : '',
      lang: typeof p.lang === 'string' ? p.lang : '',
      url: typeof p.url === 'string' && p.url ? p.url : `https://x.com/${p.handle}/status/${p.id}`,
      in_reply_to_id: typeof p.in_reply_to_id === 'string' ? p.in_reply_to_id : '',
      in_reply_to_handle: typeof p.in_reply_to_handle === 'string' ? p.in_reply_to_handle : '',
      in_reply_to_text: typeof p.in_reply_to_text === 'string' ? p.in_reply_to_text : '',
      conversation_id: typeof p.conversation_id === 'string' ? p.conversation_id : '',
      quoted_id: typeof p.quoted_id === 'string' ? p.quoted_id : '',
      reposted_id: typeof p.reposted_id === 'string' ? p.reposted_id : '',
      reposted_handle: typeof p.reposted_handle === 'string' ? p.reposted_handle : '',
      media: Array.isArray(p.media) ? p.media.filter((m) => m && typeof m.url === 'string') : [],
      links: Array.isArray(p.links) ? p.links.filter((l): l is string => typeof l === 'string') : [],
      likes: Number(p.likes) || 0,
      reposts: Number(p.reposts) || 0,
      replies: Number(p.replies) || 0,
      quotes: Number(p.quotes) || 0,
      bookmarks: Number(p.bookmarks) || 0,
      views: Number(p.views) || 0,
      is_pinned: p.is_pinned === true,
      first_seen_at: typeof p.first_seen_at === 'string' ? p.first_seen_at : new Date().toISOString(),
      last_seen_at: typeof p.last_seen_at === 'string' ? p.last_seen_at : new Date().toISOString(),
      hidden: p.hidden === true,
    });
  });
  return out;
}

/** Text with urls turned into links: returns the parts for rendering (no HTML strings). */
export function linkify(text: string): { kind: 'text' | 'link'; value: string }[] {
  const parts: { kind: 'text' | 'link'; value: string }[] = [];
  const re = /https?:\/\/[^\s<>"')\]]+/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push({ kind: 'text', value: text.slice(last, m.index) });
    parts.push({ kind: 'link', value: m[0] });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ kind: 'text', value: text.slice(last) });
  return parts;
}

export const formatCount = (n: number): string => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n));
