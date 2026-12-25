/// <reference types="bun" />
/// <reference types="node" />
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { samplePost } from '../../shared/post.test';
import { setDb } from './db';
import { FakeDb, FakeStorage } from './fake-db';
import { cachePosts, cleanHandle, exportName, fullSize, isHandle, loadCachedPosts } from './posts';

describe('the copy of the posts in this browser', () => {
  const globals = globalThis as unknown as { localStorage?: unknown };
  const before = globals.localStorage;
  let base: FakeDb;
  let old: FakeStorage;
  const demo = (id: string) => samplePost({ id, handle: 'demo' });
  beforeEach(() => { base = new FakeDb(); old = new FakeStorage(); globals.localStorage = old; setDb(base); });
  afterEach(() => { globals.localStorage = before; setDb(); });

  test('kept by handle in any case, nothing of it in localStorage', async () => {
    expect(await loadCachedPosts('demo')).toEqual([]);
    expect(await cachePosts('Demo', [demo('1')])).toBe(true);
    expect(await loadCachedPosts('demo')).toEqual([demo('1')]);
    expect(old.keys()).toEqual([]);
  });
  test('copies of an older version move, one already moved stays, other keys are not touched', async () => {
    await cachePosts('demo', [demo('2')]);
    old.setItem('twitter-posts-demo', JSON.stringify([demo('1')]));
    old.setItem('twitter-posts-other', JSON.stringify([demo('3')]));
    old.setItem('twitter-posts-broken', '{');
    old.setItem('twitter-current', 'demo');
    old.setItem('youtube-gs-config', '1');
    expect(await loadCachedPosts('demo')).toEqual([demo('2')]);
    expect(await loadCachedPosts('Other')).toEqual([demo('3')]);
    expect(old.keys()).toEqual(['twitter-current', 'youtube-gs-config']);
  });
  test('a browser that refuses: the write says so, an old copy stays and still shows, no copy is an error', async () => {
    old.setItem('twitter-posts-demo', JSON.stringify([demo('1')]));
    base.refuse = true;
    expect(await cachePosts('demo', [demo('2')])).toBe(false);
    expect(await loadCachedPosts('demo')).toEqual([demo('1')]);
    expect(old.keys()).toEqual(['twitter-posts-demo']);
    await expect(loadCachedPosts('other')).rejects.toThrow('quota');
  });
});

describe('the handle field', () => {
  test('cleanHandle takes a handle out of a profile link or an @handle', () => {
    expect(cleanHandle('  @jack ')).toBe('jack');
    expect(cleanHandle('https://x.com/jack/status/20?s=1')).toBe('jack');
    expect(cleanHandle('http://Twitter.com/jack#top')).toBe('jack');
    expect(cleanHandle('')).toBe('');
  });
  test('isHandle: 1 to 15 letters, digits or _', () => {
    expect(isHandle('jack_1')).toBe(true);
    expect(isHandle('')).toBe(false);
    expect(isHandle('a'.repeat(16))).toBe(false);
    expect(isHandle('ja-ck')).toBe(false);
  });
});

describe('exports and media', () => {
  test('exportName: x-<handle>-<date>.<ext>, feed when no handle', () => {
    const now = new Date('2026-11-28T12:00:00Z');
    expect(exportName('jack', 'csv', now)).toBe('x-jack-2026-11-28.csv');
    expect(exportName('', 'json', now)).toBe('x-feed-2026-11-28.json');
  });
  test('fullSize asks X for the large photo, leaves other links alone', () => {
    expect(fullSize('https://pbs.twimg.com/media/abc.jpg')).toBe('https://pbs.twimg.com/media/abc.jpg?name=large');
    expect(fullSize('https://pbs.twimg.com/media/abc?format=jpg')).toBe('https://pbs.twimg.com/media/abc?format=jpg&name=large');
    expect(fullSize('https://pbs.twimg.com/media/abc?format=jpg&name=small')).toBe('https://pbs.twimg.com/media/abc?format=jpg&name=small');
    expect(fullSize('https://video.twimg.com/v.mp4')).toBe('https://video.twimg.com/v.mp4');
  });
});
