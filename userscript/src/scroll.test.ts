/// <reference types="bun" />
/// <reference lib="esnext" />
import { describe, expect, test } from 'bun:test';
import { samplePost } from '../../shared/post.test';
import type { StopReason } from './gm';
import { isRetryLabel, pageKey, runSync, TimelineFeed } from './scroll';
import { DEFAULTS } from './settings';
import type { Sink } from './sink';

describe('TimelineFeed', () => {
  test('pageKey: one profile tab of one account, the handle in any case', () => {
    expect(['/Some_One', '/some_one/with_replies', '/Some_One/reposts', '/home', '/Some_One/status/1'].map(pageKey)).toEqual(['some_one/posts', 'some_one/replies', 'some_one/reposts', '', '']);
  });

  test('a run starts from the posts of its own tab only', () => {
    // Replies loaded, Posts clicked (a request), Replies shown again from X's memory (no request): the Posts answer must not start the Replies run
    const feed = new TimelineFeed();
    feed.onTimeline([samplePost({ id: '1' }), samplePost({ id: '2' })], 'some_one/posts');
    feed.onTimeline([samplePost({ id: '3' })], 'other/replies');
    expect(feed.waiting).toBe(3);
    feed.keepOnly('some_one/replies');
    expect(feed.waiting).toBe(0);
    feed.onTimeline([samplePost({ id: '4' })], 'some_one/replies');
    feed.onTimeline([samplePost({ id: '5' })], 'some_one/replies');
    feed.keepOnly('some_one/replies');
    expect(feed.take().map((p) => p.id)).toEqual(['4', '5']);
    expect(feed.waiting).toBe(0);
  });
});

describe('the Retry card of X', () => {
  test('its button is known by its label in English and Russian, with the spaces X puts around it', () => {
    expect(['Retry', 'Try again', 'Повторить попытку', '  Повторить попытку \n', 'повторить'].map(isRetryLabel)).toEqual([true, true, true, true, true]);
  });
  test('other buttons of the page are not it', () => {
    expect(['Читать', 'Показать ещё', 'Повторить попытку позже или никогда', '', 'Retry later'].map(isRetryLabel)).toEqual([false, false, false, false, false]);
  });
});

describe('the end of the timeline and a lost connection', () => {
  // a page with no cards and no buttons, timers that fire at once: only the decisions of the run are left
  const read = async (feed: TimelineFeed, online: () => boolean = () => true, during: (note: string) => void = () => {}) => {
    const keys = ['window', 'document', 'location', 'navigator', 'setTimeout', 'Event'] as const;
    const g = globalThis as unknown as Record<string, unknown>;
    const saved = keys.map((k) => [k, Object.getOwnPropertyDescriptor(g, k)] as const);
    const nothing = { querySelector: () => null, querySelectorAll: () => [] };
    const real = setTimeout;
    const set = (k: string, value: unknown) => Object.defineProperty(g, k, { value, configurable: true, writable: true });
    set('window', { innerHeight: 800, scrollBy: () => {}, scrollTo: () => {}, dispatchEvent: () => true });
    set('document', { ...nothing, body: { ...nothing, scrollHeight: 0 }, visibilityState: 'visible' });
    set('location', { pathname: '/demo' });
    set('navigator', { get onLine() { return online(); } });
    set('setTimeout', (fn: () => void) => real(fn, 0));
    const notes: string[] = [];
    try {
      const sink = { posts: new Map(), add: () => 0 } as unknown as Sink;
      const settings = { ...DEFAULTS, idleScrolls: 1, restEvery: 1000 };
      const run = await runSync({ handle: 'demo', mode: 'full', newestId: '', settings, sink, onProgress: (_s, _f, n) => { notes.push(n); during(n); }, isStopped: () => notes.length > 500 }, feed);
      return { stop: run.stop as StopReason, notes };
    } finally {
      saved.forEach(([k, d]) => { if (d) Object.defineProperty(g, k, d); else delete g[k]; });
    }
  };

  test('with a working connection it is the end', async () => {
    expect((await read(new TimelineFeed())).stop).toBe('end_of_timeline');
  });

  test('a request with no answer: tried again, then the run says the connection was lost', async () => {
    const feed = new TimelineFeed();
    feed.onStatus(0);
    const r = await read(feed);
    expect(r.stop).toBe('connection_lost');
    expect(r.notes.filter((n) => n.startsWith('connection was lost'))).toHaveLength(3);
  });

  test('offline: the run waits for the connection and does not end on its own', async () => {
    let checks = 0;
    const feed = new TimelineFeed();
    const r = await read(feed, () => (checks += 1) > 20);
    expect(r.notes).toContain('no connection: waiting for it');
    expect(r.stop).toBe('end_of_timeline');
  });

  test('posts that arrive after the break clear it', async () => {
    const feed = new TimelineFeed();
    feed.onOffline();
    const r = await read(feed, () => true, (n) => { if (n.startsWith('connection was lost')) feed.onTimeline([], 'demo/posts'); });
    expect(r.stop).toBe('end_of_timeline');
  });
});
