/// <reference types="bun" />
/// <reference types="node" />
import { describe, expect, test } from 'bun:test';
import { samplePost } from '../shared/post.test';
import { applyTable, listAll, listState, MEDIA_KINDS, columnText, EMPTY_TABLE, formatCount, hasFilters, linkify, matchFilter, postsFromJson, toCsv, TYPE_KINDS, youtubeId } from './filters';

const fmt = (iso: string) => iso.slice(0, 16).replace('T', ', ');
const posts = [
  samplePost({ id: '3', handle: 'a', text: 'Hello world', created_at: '2026-03-01T00:00:00.000Z', likes: 5, type: 'post' }),
  samplePost({ id: '2', handle: 'b', text: 'Reply to you', created_at: '2026-02-01T00:00:00.000Z', likes: 50, type: 'reply', in_reply_to_handle: 'someone', media: [{ type: 'photo', url: 'u' }] }),
  samplePost({ id: '1', handle: 'a', text: 'old quote', created_at: '2026-01-01T00:00:00.000Z', likes: 500, views: 9, type: 'quote', hidden: true }),
];
const withFilter = (col: keyof typeof EMPTY_TABLE.filters, q: string) => ({ ...EMPTY_TABLE, filters: { ...EMPTY_TABLE.filters, [col]: q } });

describe('matchFilter (the youtube syntax)', () => {
  test('and in order, or, precedence, literal spaces, empty operands', () => {
    expect(matchFilter('2022 ICT Mentorship Live', '2022*Mentorship')).toBe(true);
    expect(matchFilter('2022 ICT Mentorship Live', 'Mentorship*2022')).toBe(false);
    expect(matchFilter('2022 ICT Mentorship Live', '2022&mentorship&live')).toBe(true);
    expect(matchFilter('2016 Mentorship', '2022 Mentorship|2016 Mentorship')).toBe(true);
    expect(matchFilter('2022 Mentorship Live', '2022*Mentorship&Live|2016*Mentorship')).toBe(true);
    expect(matchFilter('aaa', 'a*a*a*a')).toBe(false);
    expect(matchFilter('anything', '')).toBe(true);
    expect(matchFilter('anything', '|*&')).toBe(true);
    expect(matchFilter('anything', ' ')).toBe(false);
  });
});

describe('applyTable', () => {
  test('default: newest first, hidden rows included', () => {
    expect(applyTable(posts, EMPTY_TABLE, fmt).map((p) => p.id)).toEqual(['3', '2', '1']);
  });
  test('column filters: type, media words, post text, hidden, datetime', () => {
    expect(applyTable(posts, withFilter('type', 'reply|quote'), fmt).map((p) => p.id)).toEqual(['2', '1']);
    expect(applyTable(posts, withFilter('media', 'photo'), fmt).map((p) => p.id)).toEqual(['2']);
    expect(applyTable(posts, withFilter('media', 'text only'), fmt).map((p) => p.id)).toEqual(['3', '1']);
    expect(applyTable([samplePost({ id: '9', links: ['https://youtu.be/dQw4w9WgXcQ'] })], withFilter('media', 'youtube'), fmt).map((p) => p.id)).toEqual(['9']);
    expect(applyTable(posts, withFilter('post', 'hello*world'), fmt).map((p) => p.id)).toEqual(['3']);
    expect(applyTable(posts, withFilter('post', '@someone'), fmt).map((p) => p.id)).toEqual(['2']);
    expect(applyTable(posts, withFilter('hidden', 'hidden'), fmt).map((p) => p.id)).toEqual(['1']);
    expect(applyTable(posts, withFilter('hidden', 'visible'), fmt).map((p) => p.id)).toEqual(['3', '2']);
    expect(applyTable(posts, withFilter('datetime', '2026-02'), fmt).map((p) => p.id)).toEqual(['2']);
  });
  test('url column: filter by a part of the link, sort by the link', () => {
    const list = posts.map((p) => ({ ...p, url: `https://x.com/someone/status/${p.id}` }));
    expect(applyTable(list, withFilter('url', 'status/2'), fmt).map((p) => p.id)).toEqual(['2']);
    expect(applyTable(list, withFilter('url', 'X.COM*status/1|status/3'), fmt).map((p) => p.id)).toEqual(['3', '1']);
    expect(applyTable(list, { ...EMPTY_TABLE, sort: { key: 'url', dir: 'asc' } }, fmt).map((p) => p.id)).toEqual(['1', '2', '3']);
    expect(EMPTY_TABLE.filters.url).toBe('');
  });
  test('media dropdown: ticked kinds, none = text only, any mix', () => {
    const list = [...posts, samplePost({ id: '4', media: [{ type: 'video', url: 'v' }, { type: 'gif', url: 'g' }] })];
    expect(applyTable(list, { ...EMPTY_TABLE, media: ['photo'] }, fmt).map((p) => p.id)).toEqual(['2']);
    expect(applyTable(list, { ...EMPTY_TABLE, media: ['video'] }, fmt).map((p) => p.id)).toEqual(['4']);
    expect(applyTable(list, { ...EMPTY_TABLE, media: ['!media'] }, fmt).map((p) => p.id)).toEqual(['3', '1']);
    expect(applyTable(list, { ...EMPTY_TABLE, media: ['photo', 'gif'] }, fmt).map((p) => p.id)).toEqual(['4', '2']);
    expect(applyTable(list, { ...EMPTY_TABLE, media: ['media', '!photo'] }, fmt).map((p) => p.id)).toEqual(['4']);
    expect(applyTable(list, { ...EMPTY_TABLE, media: ['!video'] }, fmt).map((p) => p.id)).toEqual(['3', '2', '1']);
    expect(applyTable(list, { ...EMPTY_TABLE, media: ['video', '!gif'] }, fmt).map((p) => p.id)).toEqual([]);
    expect(hasFilters({ ...EMPTY_TABLE, media: ['gif'] })).toBe(true);
  });
  test('sorting by column and direction', () => {
    expect(applyTable(posts, { ...EMPTY_TABLE, sort: { key: 'datetime', dir: 'asc' } }, fmt).map((p) => p.id)).toEqual(['1', '2', '3']);
    expect(applyTable(posts, { ...EMPTY_TABLE, sort: { key: 'stats', dir: 'desc' } }, fmt).map((p) => p.id)).toEqual(['1', '2', '3']);
    expect(applyTable(posts, { ...EMPTY_TABLE, sort: { key: 'type', dir: 'asc' } }, fmt).map((p) => p.id)).toEqual(['3', '1', '2']);
    expect(hasFilters(EMPTY_TABLE)).toBe(false);
    expect(hasFilters(withFilter('post', 'x'))).toBe(true);
  });
  test('type dropdown: kinds, pinned, the ! twins, any mix', () => {
    const list = [...posts, samplePost({ id: '4', type: 'repost', is_pinned: true })];
    expect(applyTable(list, { ...EMPTY_TABLE, types: ['reply'] }, fmt).map((p) => p.id)).toEqual(['2']);
    expect(applyTable(list, { ...EMPTY_TABLE, types: ['pinned'] }, fmt).map((p) => p.id)).toEqual(['4']);
    expect(applyTable(list, { ...EMPTY_TABLE, types: ['!reply', '!repost'] }, fmt).map((p) => p.id)).toEqual(['3', '1']);
    expect(applyTable(list, { ...EMPTY_TABLE, types: ['repost', '!pinned'] }, fmt).map((p) => p.id)).toEqual([]);
    expect(applyTable(list, { ...EMPTY_TABLE, types: ['post', 'reply'], media: ['!media'] }, fmt).map((p) => p.id)).toEqual(['3']);
    expect(TYPE_KINDS.map((k) => k.key)).toEqual(['post', '!post', 'reply', '!reply', 'repost', '!repost', 'quote', '!quote', 'pinned', '!pinned']);
    expect(hasFilters({ ...EMPTY_TABLE, types: ['quote'] })).toBe(true);
  });

  test('columnText: type names pinned, media names the kinds and youtube', () => {
    const p = samplePost({ is_pinned: true, media: [{ type: 'video', url: 'v' }, { type: 'gif', url: 'g' }], links: ['https://www.youtube.com/watch?v=dQw4w9WgXcQ'] });
    expect(columnText(p, 'type', fmt)).toBe('post pinned');
    expect(columnText(p, 'media', fmt)).toBe('🎬 video gif ▶ youtube media');
  });
  test('youtubeId', () => {
    expect(youtubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1')).toBe('dQw4w9WgXcQ');
    expect(youtubeId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(youtubeId('https://youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(youtubeId('https://example.com/watch?v=dQw4w9WgXcQ')).toBeNull();
  });
});

describe('csv, json import, linkify', () => {
  test('csv quotes commas, quotes and new lines', () => {
    const csv = toCsv([samplePost({ text: 'a,"b"\nc' })]);
    const lines = csv.split('\r\n');
    expect(lines[0].startsWith('id,handle,author_name')).toBe(true);
    expect(lines[1]).toContain('"a,""b""\nc"');
  });
  test('csv marks a text a spreadsheet would run as a formula', () => {
    ['=1+1', '+1', '-1', '@demo hi'].forEach((text) => expect(toCsv([samplePost({ text })])).toContain(`,'${text},`));
    expect(toCsv([samplePost({ text: '=a,b' })])).toContain(`"'=a,b"`);
    expect(toCsv([samplePost({ text: 'plain = text' })])).toContain(',plain = text,');
  });
  test('postsFromJson accepts the badge file and a bare array, skips junk', () => {
    const file = JSON.stringify({ version: '2.0.0', posts: [samplePost(), { id: 5 }, null, { id: 'x', handle: 'H', likes: '3' }] });
    const got = postsFromJson(file);
    expect(got.length).toBe(2);
    expect(got[0]).toEqual(samplePost());
    expect(got[1].handle).toBe('H');
    expect(got[1].likes).toBe(3);
    expect(got[1].url).toBe('https://x.com/H/status/x');
    expect(postsFromJson('[]')).toEqual([]);
    expect(() => postsFromJson('nope')).toThrow('Not a JSON file');
    expect(() => postsFromJson('{"a":1}')).toThrow('No "posts" array');
  });
  test('linkify splits urls out of text', () => {
    expect(linkify('see https://a.b/c. ok')).toEqual([
      { kind: 'text', value: 'see ' }, { kind: 'link', value: 'https://a.b/c.' }, { kind: 'text', value: ' ok' },
    ]);
    expect(linkify('plain')).toEqual([{ kind: 'text', value: 'plain' }]);
    expect(linkify('')).toEqual([]);
  });
  test('formatCount', () => {
    expect(formatCount(999)).toBe('999');
    expect(formatCount(1500)).toBe('1.5K');
    expect(formatCount(2_300_000)).toBe('2.3M');
  });
});

describe('All and None of the dropdown lists', () => {
  const stateOf = (kinds: { key: string }[], ticked: string[]) => listState(kinds, ticked);
  test('All from empty ticks the positives only, so the list keeps posts', () => {
    expect(listAll(TYPE_KINDS)).toEqual(['post', 'reply', 'repost', 'quote', 'pinned']);
    expect(listAll(MEDIA_KINDS)).toEqual(['photo', 'video', 'gif', 'media']);
    expect(stateOf(TYPE_KINDS, [])).toEqual({ allDisabled: false, noneDisabled: true });
    expect(applyTable(posts, { ...EMPTY_TABLE, types: listAll(TYPE_KINDS) as never }, fmt).length).toBe(3);
  });
  test('a mix with a twin ticked: both buttons are on', () => {
    expect(stateOf(TYPE_KINDS, ['post', '!reply'])).toEqual({ allDisabled: false, noneDisabled: false });
    expect(stateOf(MEDIA_KINDS, [...listAll(MEDIA_KINDS), '!gif']).allDisabled).toBe(false);
  });
  test('the All state disables All, not None; None from a mix is the empty list', () => {
    expect(stateOf(MEDIA_KINDS, listAll(MEDIA_KINDS))).toEqual({ allDisabled: true, noneDisabled: false });
    expect(stateOf(MEDIA_KINDS, [])).toEqual({ allDisabled: false, noneDisabled: true });
  });
});
