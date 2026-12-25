/// <reference lib="esnext" />
// =========================================================================
// Post: the one record both halves of the app share.
// - userscript/ (Tampermonkey on x.com) builds posts from X's GraphQL timeline responses (parse.ts)
// - src/ (the viewer on GitHub Pages) writes them to a Google Sheet tab and shows them
// The sheet row layout (POST_HEADERS, toRow, fromRow) lives here so a column added in one place is
// added in the other. IDs are strings everywhere: X ids exceed the safe integer range of JS.
// =========================================================================

export type PostType = 'post' | 'reply' | 'repost' | 'quote';

export type Media = { type: 'photo' | 'video' | 'gif'; url: string };

export type Post = {
  id: string;
  handle: string;          // author screen name, lowercase, no @
  author_name: string;
  created_at: string;      // ISO 8601 UTC
  type: PostType;
  text: string;            // full text, t.co links expanded
  lang: string;
  url: string;             // https://x.com/<handle>/status/<id>
  in_reply_to_id: string;
  in_reply_to_handle: string;
  in_reply_to_text: string; // what the other person wrote (replies only, from the conversation module; '' when unknown)
  conversation_id: string;
  quoted_id: string;
  reposted_id: string;
  reposted_handle: string;
  media: Media[];
  links: string[];         // expanded external urls
  likes: number;
  reposts: number;
  replies: number;
  quotes: number;
  bookmarks: number;
  views: number;
  is_pinned: boolean;
  first_seen_at: string;   // ISO, set once
  last_seen_at: string;    // ISO, every capture
  hidden: boolean;         // marked by the owner in the viewer (crossed eye): out of the feed, never reset by a capture
  source?: PostSource;     // how this capture was read; never a sheet column, a row read back from the sheet has none
  context?: boolean;       // capture only: an older post X shows above a newer one of the same conversation, never a place to stop a run at
};

/** `graphql`: X's own answer (a request or the one rendered into the page), exact. `dom`: the rendered card, poorer and partly guessed. */
export type PostSource = 'graphql' | 'dom';

export const POST_HEADERS = [
  'id', 'handle', 'author_name', 'created_at', 'type', 'text', 'lang', 'url',
  'in_reply_to_id', 'in_reply_to_handle', 'conversation_id', 'quoted_id', 'reposted_id', 'reposted_handle',
  'media', 'links', 'likes', 'reposts', 'replies', 'quotes', 'bookmarks', 'views',
  'is_pinned', 'first_seen_at', 'last_seen_at', 'hidden', 'in_reply_to_text',
] as const;

/** Column letter of the last header: A1 ranges of a posts tab are `A:${LAST_COL}`. */
export function columnLetter(n: number): string {
  let s = '';
  for (let i = n; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s;
  return s;
}
export const LAST_COL = columnLetter(POST_HEADERS.length);
const HIDDEN_AT = POST_HEADERS.indexOf('hidden');
/** The column of the owner's 🙈 marks: only the viewer writes it into a row that exists. */
export const HIDDEN_COL = columnLetter(HIDDEN_AT + 1);

export const POST_TYPES: PostType[] = ['post', 'reply', 'repost', 'quote'];

const CELL_LIMIT = 50_000; // Google Sheets: characters per cell
const TRUNCATED = '…[truncated]';

export function clampCell(s: string): string {
  return s.length > CELL_LIMIT ? s.slice(0, CELL_LIMIT - TRUNCATED.length) + TRUNCATED : s;
}

export function toRow(p: Post): string[] {
  return [
    p.id, p.handle, p.author_name, p.created_at, p.type, clampCell(p.text), p.lang, p.url,
    p.in_reply_to_id, p.in_reply_to_handle, p.conversation_id, p.quoted_id, p.reposted_id, p.reposted_handle,
    clampCell(JSON.stringify(p.media)), clampCell(JSON.stringify(p.links)),
    String(p.likes), String(p.reposts), String(p.replies), String(p.quotes), String(p.bookmarks), String(p.views),
    p.is_pinned ? 'TRUE' : 'FALSE', p.first_seen_at, p.last_seen_at, p.hidden ? 'TRUE' : 'FALSE', clampCell(p.in_reply_to_text),
  ];
}

/** The cells of a known row `n` around `hidden`: a read that rewrites the row never undoes a mark set since it read the tab. */
export function rowAroundHidden(p: Post, n: number): { cells: string; values: string[] }[] {
  const row = toRow(p);
  return [
    { cells: `A${n}:${columnLetter(HIDDEN_AT)}${n}`, values: row.slice(0, HIDDEN_AT) },
    { cells: `${columnLetter(HIDDEN_AT + 2)}${n}:${LAST_COL}${n}`, values: row.slice(HIDDEN_AT + 1) },
  ];
}

function cell(row: unknown[], i: number): string {
  const v = row[i];
  return v === undefined || v === null ? '' : String(v);
}

function num(row: unknown[], i: number): number {
  const n = Number(cell(row, i).replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function jsonArray<T>(s: string, guard: (x: unknown) => x is T): T[] {
  try {
    const v: unknown = JSON.parse(s || '[]');
    return Array.isArray(v) ? v.filter(guard) : [];
  } catch {
    return [];
  }
}

const isMedia = (x: unknown): x is Media =>
  typeof x === 'object' && x !== null && typeof (x as Media).url === 'string' && typeof (x as Media).type === 'string';
const isString = (x: unknown): x is string => typeof x === 'string';

export function isPostType(s: string): s is PostType {
  return (POST_TYPES as string[]).includes(s);
}

/** A sheet row back to a Post; `null` when the row has no id (an empty or hand-edited line). */
/**
 * The creation time X encodes in a post id (a snowflake: milliseconds since 2010-11-04T01:42:54.657Z in the bits above 22),
 * '' for an id that is not one. Rows the DOM reader wrote without a date get it back from here.
 */
export function dateFromId(id: string): string {
  if (!/^\d{15,20}$/.test(id)) return '';
  const ms = Number(BigInt(id) / BigInt(4194304)) + 1288834974657;
  return Number.isFinite(ms) && ms > 1288834974657 ? new Date(ms).toISOString() : '';
}

/** Which profile tab a path shows: X splits Posts, Replies and Reposts since Nov 2026; media and the rest count as all. */
export type ProfileTab = 'posts' | 'replies' | 'reposts' | 'all';
export function tabOfPath(pathname: string): ProfileTab {
  const m = /^\/[A-Za-z0-9_]{1,15}(?:\/([a-z_]+))?\/?$/.exec(pathname);
  if (!m) return 'all';
  const sub = m[1] || '';
  return sub === '' ? 'posts' : sub === 'with_replies' ? 'replies' : sub === 'reposts' ? 'reposts' : 'all';
}

/** A row worth stopping an incremental run at: it has text or media (a row the broken Nov 2026 DOM reader wrote has neither). */
export const isComplete = (p: Post): boolean => p.text.trim() !== '' || p.media.length > 0;

/** Empty rows of posts older than this many days never hold the frontier back: only a recent post can be a hole a run must refill. */
export const HOLE_DAYS = 30;

/**
 * Where an incremental run on each profile tab may stop: the newest complete, unpinned row of that tab's kind that is
 * older than every empty row (a hole) of a post made in the last HOLE_DAYS. So a run on Replies never stops at a newer post
 * that came from the Posts tab, and a run goes on past complete rows until it has rewritten every hole below them (the
 * owner's 23 Nov run: a ＋ filled the first page, the next ＋ stopped on it and left the rows below it empty).
 */
export function newestIds(posts: Post[], now = Date.now()): Record<ProfileTab, string> {
  const out: Record<ProfileTab, string> = { posts: '', replies: '', reposts: '', all: '' };
  const kindOf = (p: Post): ProfileTab => (p.type === 'reply' ? 'replies' : p.type === 'repost' ? 'reposts' : 'posts');
  const since = now - HOLE_DAYS * 86_400_000;
  let hole = '';
  posts.forEach((p) => {
    if (p.is_pinned || isComplete(p)) return;
    // by the post's own date, not first_seen_at: the whole archive was first seen in the same weeks (v2 started 2026-10-30),
    // so an old post that is legitimately empty made 2.4.2 run back through October (owner, 23 Nov)
    const made = Date.parse(p.created_at || dateFromId(p.id));
    if (!Number.isFinite(made) || made < since) return;
    if (!hole || compareIds(p.id, hole) < 0) hole = p.id;
  });
  posts.forEach((p) => {
    if (p.is_pinned || !isComplete(p)) return;
    if (hole && compareIds(p.id, hole) >= 0) return;
    const k = kindOf(p);
    if (!out[k] || compareIds(p.id, out[k]) > 0) out[k] = p.id;
    if (!out.all || compareIds(p.id, out.all) > 0) out.all = p.id;
  });
  return out;
}

export function fromRow(row: unknown[]): Post | null {
  const id = cell(row, 0).trim();
  if (!id) return null;
  const type = cell(row, 4);
  const created = cell(row, 3);
  return {
    id,
    handle: cell(row, 1),
    author_name: cell(row, 2),
    created_at: created || dateFromId(id),
    type: isPostType(type) ? type : 'post',
    text: cell(row, 5),
    lang: cell(row, 6),
    url: cell(row, 7) || `https://x.com/${cell(row, 1)}/status/${id}`,
    in_reply_to_id: cell(row, 8),
    in_reply_to_handle: cell(row, 9),
    conversation_id: cell(row, 10),
    quoted_id: cell(row, 11),
    reposted_id: cell(row, 12),
    reposted_handle: cell(row, 13),
    // the same url twice is one item: rows the card reader wrote before 2.6.1 hold a gif as its poster and its video
    media: jsonArray(cell(row, 14), isMedia).filter((m, i, all) => all.findIndex((x) => x.url === m.url) === i),
    links: jsonArray(cell(row, 15), isString),
    likes: num(row, 16),
    reposts: num(row, 17),
    replies: num(row, 18),
    quotes: num(row, 19),
    bookmarks: num(row, 20),
    views: num(row, 21),
    is_pinned: cell(row, 22).toUpperCase() === 'TRUE',
    first_seen_at: cell(row, 23) || created,
    last_seen_at: cell(row, 24) || cell(row, 23) || created,
    hidden: cell(row, 25).toUpperCase() === 'TRUE',
    in_reply_to_text: cell(row, 26),
  };
}

/** Snowflake ids grow with time: compare as numbers of any length (never parse them, they overflow). */
export function compareIds(a: string, b: string): number {
  const x = a.replace(/^0+/, '');
  const y = b.replace(/^0+/, '');
  if (x.length !== y.length) return x.length - y.length;
  return x < y ? -1 : x > y ? 1 : 0;
}

/** Newest first: by created_at, ties (and missing dates) by id. */
export function byNewest(a: Post, b: Post): number {
  if (a.created_at !== b.created_at) return a.created_at < b.created_at ? 1 : -1;
  return compareIds(b.id, a.id);
}

/** Fields a card read from the screen may never change once a row has them: it guesses the kind and sees rounded counts. */
const EMPTY = (v: unknown): boolean => v === '' || v === 0 || v === undefined || (Array.isArray(v) && v.length === 0);

/**
 * One known post met again. Three cases by how the capture was read:
 * - `graphql` (X's own answer): it is the truth. Its kind replaces the stored one (a row the card reader first stored as
 *   `reply` on the Replies tab becomes the `post` it is) and a post that answers nobody loses the stored reply fields;
 *   an empty text, a 0 count or no media still keep the stored value
 * - `dom` (the rendered card): it only fills what the row lacks and moves last_seen_at. It never touches a filled field,
 *   so "1K" views never replace 1,043 and a guessed kind never replaces the stored one
 * - unknown (an imported file, an older outbox batch): as before, a filled field wins and `post` keeps the stored kind
 * `hidden` belongs to the owner (set in the viewer) and first_seen_at is set once: no capture resets them.
 */
export function mergeOne(old: Post, p: Post): Post {
  const next = { ...old } as Record<string, unknown>;
  const prev = old as unknown as Record<string, unknown>;
  const fillOnly = p.source === 'dom';
  Object.entries(p).forEach(([k, v]) => {
    if (k === 'source' || k === 'context') return;
    if (EMPTY(v) && !EMPTY(prev[k])) return;
    if (fillOnly && !EMPTY(prev[k]) && k !== 'last_seen_at') return;
    next[k] = v;
  });
  const merged = next as unknown as Post;
  const type = p.source === 'graphql' ? p.type : fillOnly || p.type === 'post' ? old.type : p.type;
  const out: Post = { ...merged, type, first_seen_at: old.first_seen_at || p.first_seen_at, is_pinned: p.is_pinned || old.is_pinned, hidden: old.hidden };
  if (p.source === 'graphql' && type !== 'reply') { out.in_reply_to_id = ''; out.in_reply_to_handle = ''; out.in_reply_to_text = ''; }
  delete out.source;
  delete out.context;
  return out;
}

/**
 * A profile has one pinned post, so a fresh capture of one (read from x.com, not from a file) unpins the older rows of
 * that account. A post met without the mark tells nothing: the usual record of a still pinned post has none.
 */
export function unpinned(row: Post, captured: Post[]): boolean {
  if (!row.is_pinned) return false;
  const pins = captured.filter((p) => p.is_pinned && p.source && sameHandle(p.handle, row.handle));
  return pins.length > 0 && !pins.some((p) => p.id === row.id);
}

/**
 * Merge captured posts into the stored list: a known id keeps its first_seen_at and takes the fresh
 * counts, text and last_seen_at; a new id is added. Returns the merged list newest first and the counts.
 */
export function mergePosts(stored: Post[], captured: Post[]): { posts: Post[]; inserted: number; updated: number } {
  const byId = new Map<string, Post>();
  stored.forEach((p) => byId.set(p.id, unpinned(p, captured) ? { ...p, is_pinned: false } : p));
  let inserted = 0;
  let updated = 0;
  captured.forEach((p) => {
    const old = byId.get(p.id);
    if (old) {
      byId.set(p.id, mergeOne(old, p));
      updated += 1;
    } else {
      const { source: _source, context: _context, ...row } = p;
      byId.set(p.id, row);
      inserted += 1;
    }
  });
  const posts = Array.from(byId.values()).sort(byNewest);
  return { posts, inserted, updated };
}

const MONTHS: Record<string, string> = {
  Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06',
  Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12',
};

/** X's "Wed Oct 10 20:19:24 +0000 2018" to "2018-10-10T20:19:24.000Z"; an unknown format is returned as is. */
export function isoFromXDate(s: string): string {
  const m = /^\w{3} (\w{3}) (\d{1,2}) (\d{2}:\d{2}:\d{2}) ([+-]\d{4}) (\d{4})$/.exec((s || '').trim());
  if (!m) {
    const t = Date.parse(s);
    return Number.isFinite(t) ? new Date(t).toISOString() : s || '';
  }
  const [, mon, day, time, zone, year] = m;
  const month = MONTHS[mon];
  if (!month) return s;
  const t = Date.parse(`${year}-${month}-${day.padStart(2, '0')}T${time}${zone.slice(0, 3)}:${zone.slice(3)}`);
  return Number.isFinite(t) ? new Date(t).toISOString() : s;
}

/** The handle of a profile url path, case kept: `/ElonMusk`, `/elonmusk/with_replies`, `/elonmusk/media`; null elsewhere. */
export function handleFromPath(pathname: string): string | null {
  const m = /^\/([A-Za-z0-9_]{1,15})(?:\/(?:with_replies|reposts|media|highlights|likes|articles))?\/?$/.exec(pathname);
  if (!m) return null;
  if (RESERVED.has(m[1].toLowerCase())) return null;
  return m[1];
}

/** X handles are case-insensitive: `Demo_User` and `demo_user` are one account. */
export const sameHandle = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

const RESERVED = new Set([
  'home', 'explore', 'notifications', 'messages', 'i', 'search', 'settings', 'compose', 'login', 'logout',
  'signup', 'tos', 'privacy', 'about', 'jobs', 'hashtag', 'intent', 'share', 'account', 'bookmarks', 'lists',
  'communities', 'premium', 'verified', 'download', 'help', 'who_to_follow', 'connect_people', 'grok',
]);

// ---- the sheet tab of an account (used by the viewer and by the userscript's direct writes) ----

export const TAB_PREFIX = 'X-';
/** The tab name keeps the handle's case as X shows it (`X-Demo_User`); tabs are looked up case-insensitively (findTab). */
export const tabOf = (handle: string): string => `${TAB_PREFIX}${handle.replace(/[^A-Za-z0-9_]/g, '_').slice(0, 80)}`;
/** The existing tab for a wanted name, whatever its case; undefined when there is none. */
export const findTab = (titles: string[], wanted: string): string | undefined => titles.find((t) => t.toLowerCase() === wanted.toLowerCase());
export const handleOfTab = (title: string): string | null => (title.startsWith(TAB_PREFIX) ? title.slice(TAB_PREFIX.length) : null);
export const quoteTab = (name: string): string => (/^[A-Za-z0-9_]+$/.test(name) ? name : `'${name.replace(/'/g, "''")}'`);
/** `A1` range of a tab, url encoded for the values endpoints. */
export const rangeOf = (tab: string, cells: string): string => encodeURIComponent(`${quoteTab(tab)}!${cells}`);

/** The first row number of an `updatedRange` like `'X-abc'!A1400:Y1402` (what `values:append` answers), 0 when unreadable. */
export function firstRowOfRange(range: string): number {
  const m = /!([A-Z]+)(\d+)(?::|$)/.exec(range || '');
  return m ? Number(m[2]) : 0;
}

/** Google credentials the viewer shares with the userscript through Tampermonkey storage. */
export type GoogleCreds = { token: string; expiresAt: number; spreadsheetId: string; email: string };

export function isCredsFresh(c: GoogleCreds | null | undefined, now = Date.now()): c is GoogleCreds {
  return !!c && typeof c.token === 'string' && !!c.token && typeof c.spreadsheetId === 'string' && !!c.spreadsheetId && typeof c.expiresAt === 'number' && c.expiresAt - now > 60_000;
}
