/// <reference types="bun" />
/// <reference lib="esnext" />
import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mergePosts, type Post } from '../../shared/post';
import { samplePost } from '../../shared/post.test';
import { dropHidden, flushPending, keepHidden, keepPosts, pendingHandles, pendingOf, withPending } from './pending';

const globals = globalThis as unknown as { localStorage?: unknown };
const before = globals.localStorage;
let full = false;
const demo = (id: string, over: Partial<Post> = {}) => samplePost({ id, handle: 'demo', created_at: `2026-10-01T10:00:0${id.slice(-1)}.000Z`, ...over });
const ids = (l: Post[]) => l.map((p) => p.id);

beforeEach(() => {
  const m = new Map<string, string>();
  full = false;
  globals.localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { if (full) throw new Error('quota'); m.set(k, v); } };
});
afterEach(() => { globals.localStorage = before; });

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
  keepPosts('Demo', [demo('1003'), demo('1004')]);
  expect(pendingHandles()).toEqual(['Demo']);
  expect(ids(withPending(tab.rows, pendingOf('demo')))).toEqual(['1004', '1003', '1002', '1001']);
  expect(await flushPending('demo', to)).toBe(true);
  expect(ids(tab.rows)).toEqual(['1004', '1003', '1002', '1001']);
  expect(pendingHandles()).toEqual([]);
});

test('a tab deleted by hand stays empty: only what waits is written, never the copy of the posts', async () => {
  const { tab, to } = tabOf([]);
  keepHidden('demo', '1001', true);
  expect(await flushPending('demo', to)).toBe(true);
  expect(tab.rows).toEqual([]);
  expect(pendingOf('demo')).toBeNull();
});

test('a post hidden before the connect stays hidden, one just imported too', async () => {
  const { tab, to } = tabOf([demo('1002'), demo('1001', { hidden: true })]);
  keepPosts('demo', [demo('1003')]);
  keepHidden('demo', '1002', true);
  keepHidden('demo', '1003', true);
  keepHidden('demo', '1001', false);
  const marks = (l: Post[]) => l.map((p) => `${p.id}:${p.hidden}`);
  const want = ['1003:true', '1002:true', '1001:false'];
  expect(marks(withPending(tab.rows, pendingOf('demo')))).toEqual(want);
  await flushPending('demo', to);
  expect(marks(tab.rows)).toEqual(want);
});

test('what failed keeps waiting and stays on screen', async () => {
  const { tab, to } = tabOf([demo('1001')]);
  keepPosts('demo', [demo('1002')]);
  keepHidden('demo', '1001', true);
  tab.fail = 'store';
  expect(await flushPending('demo', to)).toBe(false);
  expect(ids(withPending(tab.rows, pendingOf('demo')))).toEqual(['1002', '1001']);
  tab.fail = 'hide';
  expect(await flushPending('demo', to)).toBe(false);
  expect(pendingOf('demo')).toMatchObject({ posts: [], hidden: { 1001: true } });
  tab.fail = '';
  expect(await flushPending('demo', to)).toBe(true);
});

test('a mark changed again while the first was written keeps waiting; accounts do not mix', () => {
  keepHidden('demo', '1001', true);
  keepHidden('other', '2001', true);
  keepHidden('demo', '1001', false);
  dropHidden('demo', { 1001: true });
  expect(pendingOf('demo')?.hidden).toEqual({ 1001: false });
  dropHidden('demo', { 1001: false });
  expect(pendingHandles()).toEqual(['other']);
});

test('a full browser storage is reported, not swallowed', () => {
  full = true;
  expect(keepPosts('demo', [demo('1001')])).toBe(false);
  expect(keepHidden('demo', '1001', true)).toBe(false);
});
