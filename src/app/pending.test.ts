/// <reference types="bun" />
/// <reference lib="esnext" />
import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mergePosts, type Post } from '../../shared/post';
import { samplePost } from '../../shared/post.test';
import { setDb } from './db';
import { FakeDb, FakeStorage } from './fake-db';
import { dropHidden, flushPending, keepHidden, keepPosts, pendingHandles, pendingOf, withPending } from './pending';

const globals = globalThis as unknown as { localStorage?: unknown };
const before = globals.localStorage;
let base: FakeDb;
let old: FakeStorage;
const demo = (id: string, over: Partial<Post> = {}) => samplePost({ id, handle: 'demo', created_at: `2026-10-01T10:00:0${id.slice(-1)}.000Z`, ...over });
const ids = (l: Post[]) => l.map((p) => p.id);

beforeEach(() => { base = new FakeDb(); old = new FakeStorage(); globals.localStorage = old; setDb(base); });
afterEach(() => { globals.localStorage = before; setDb(); });

/** The tab as storePosts and writeHidden change it. */
const tabOf = (rows: Post[]) => {
  const tab = { rows, fail: '' };
  return { tab, to: {
    store: async (_h: string, posts: Post[]) => { if (tab.fail === 'store') return false; tab.rows = mergePosts(tab.rows, posts).posts; return true; },
    hide: async (_h: string, marks: Record<string, boolean>) => { if (tab.fail === 'hide') return false; tab.rows = tab.rows.map((p) => (p.id in marks ? { ...p, hidden: marks[p.id] } : p)); return true; },
  } };
};

test('posts imported without a connection reach the tab on connect, then nothing waits', async () => {
  const { tab, to } = tabOf([demo('1002'), demo('1001')]);
  await keepPosts('Demo', [demo('1003'), demo('1004')]);
  expect(await pendingHandles()).toEqual(['Demo']);
  expect(ids(withPending(tab.rows, await pendingOf('demo')))).toEqual(['1004', '1003', '1002', '1001']);
  expect(await flushPending('demo', to)).toBe(true);
  expect(ids(tab.rows)).toEqual(['1004', '1003', '1002', '1001']);
  expect(await pendingHandles()).toEqual([]);
});

test('a tab deleted by hand stays empty: only what waits is written, never the copy of the posts', async () => {
  const { tab, to } = tabOf([]);
  await keepHidden('demo', '1001', true);
  expect(await flushPending('demo', to)).toBe(true);
  expect(tab.rows).toEqual([]);
  expect(await pendingOf('demo')).toBeNull();
});

test('a post hidden before the connect stays hidden, one just imported too', async () => {
  const { tab, to } = tabOf([demo('1002'), demo('1001', { hidden: true })]);
  await keepPosts('demo', [demo('1003')]);
  await keepHidden('demo', '1002', true);
  await keepHidden('demo', '1003', true);
  await keepHidden('demo', '1001', false);
  const marks = (l: Post[]) => l.map((p) => `${p.id}:${p.hidden}`);
  const want = ['1003:true', '1002:true', '1001:false'];
  expect(marks(withPending(tab.rows, await pendingOf('demo')))).toEqual(want);
  await flushPending('demo', to);
  expect(marks(tab.rows)).toEqual(want);
});

test('what failed keeps waiting and stays on screen', async () => {
  const { tab, to } = tabOf([demo('1001')]);
  await keepPosts('demo', [demo('1002')]);
  await keepHidden('demo', '1001', true);
  tab.fail = 'store';
  expect(await flushPending('demo', to)).toBe(false);
  expect(ids(withPending(tab.rows, await pendingOf('demo')))).toEqual(['1002', '1001']);
  tab.fail = 'hide';
  expect(await flushPending('demo', to)).toBe(false);
  expect(await pendingOf('demo')).toMatchObject({ posts: [], hidden: { 1001: true } });
  tab.fail = '';
  expect(await flushPending('demo', to)).toBe(true);
});

test('a mark changed again while the first was written keeps waiting; accounts do not mix', async () => {
  await keepHidden('demo', '1001', true);
  await keepHidden('other', '2001', true);
  await keepHidden('demo', '1001', false);
  await dropHidden('demo', { 1001: true });
  expect((await pendingOf('demo'))?.hidden).toEqual({ 1001: false });
  await dropHidden('demo', { 1001: false });
  expect(await pendingHandles()).toEqual(['other']);
});

test('a full browser storage is reported, not swallowed', async () => {
  base.refuse = true;
  expect(await keepPosts('demo', [demo('1001')])).toBe(false);
  expect(await keepHidden('demo', '1001', true)).toBe(false);
});

test('what an older version left in localStorage waits on, under what waits already, and its key goes', async () => {
  await keepPosts('demo', [demo('1002')]);
  await keepHidden('demo', '1001', false);
  old.setItem('twitter-pending', JSON.stringify({
    demo: { handle: 'Demo', posts: [demo('1003')], hidden: { 1001: true, 1002: true } },
    other: { handle: 'Other', posts: [], hidden: { 2001: true } },
  }));
  const [p, handles] = await Promise.all([pendingOf('demo'), pendingHandles()]);
  expect(ids(p?.posts || [])).toEqual(['1003', '1002']);
  expect(p?.hidden).toEqual({ 1001: false, 1002: true });
  expect(handles.sort()).toEqual(['Other', 'demo']);
  expect(old.keys()).toEqual([]);
});

test('what could not be moved keeps waiting in its old key', async () => {
  old.setItem('twitter-pending', JSON.stringify({ demo: { handle: 'demo', posts: [demo('1001')], hidden: {} } }));
  base.refuse = true;
  expect(await pendingOf('demo')).toBeNull();
  expect(old.keys()).toEqual(['twitter-pending']);
  base.refuse = false;
  expect(ids((await pendingOf('demo'))?.posts || [])).toEqual(['1001']);
  expect(old.keys()).toEqual([]);
});
