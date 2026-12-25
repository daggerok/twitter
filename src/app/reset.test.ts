/// <reference types="bun" />
/// <reference lib="esnext" />
// copy of fidelity-accounts src/viewer/app/reset.test.ts, adapted: fakes of fake-db.ts instead of happy-dom, twitter's keys
import { afterEach, expect, test } from 'bun:test';
import { setDb } from './db';
import { FakeDb, FakeStorage } from './fake-db';
import { appKeys, fullReset, resetView, VIEW_KEYS } from './reset';

afterEach(() => setDb());

// every app on daggerok.github.io shares one localStorage (one origin): 'youtube-gs-config' and 'other-app.setting'
// stand for a neighbour's keys that a reset of this app must never touch
const SEED = ['twitter-gs-config', 'twitter-current', 'twitter-posts-fixtureacc', 'twitter-theme', 'twitter-lang', 'twitter-filters', 'twitter-scale',
  'twitter-panel-setup', 'twitter-panel-log', 'twitter-settings-sections', 'xsync-google-token', 'youtube-gs-config', 'other-app.setting'];
const seeded = (): FakeStorage => { const s = new FakeStorage(); SEED.forEach((k) => s.setItem(k, '1')); return s; };

test('Reset clears the look and the choices, never the setup, the posts copies or a neighbour app key', () => {
  const s = seeded();
  let reloaded = false;
  resetView(s, () => { reloaded = true; });
  expect(reloaded).toBe(true);
  expect(s.keys()).toEqual(['other-app.setting', 'twitter-current', 'twitter-gs-config', 'twitter-posts-fixtureacc', 'xsync-google-token', 'youtube-gs-config']);
  expect(VIEW_KEYS).not.toContain('twitter-gs-config');
});

test('Full reset signs out of Google first, then clears every key of this app in both storages, a neighbour keeps its keys', async () => {
  const base = new FakeDb();
  setDb(base);
  base.stores.posts.set('fixtureacc', [1]);
  base.stores.pending.set('fixtureacc', {});
  const local = seeded();
  const session = new FakeStorage();
  session.setItem('twitter-setup-later', '1');
  session.setItem('other-app.session', '1');
  const order: string[] = [];
  await fullReset(() => { order.push(`disconnect:${local.getItem('xsync-google-token') ?? 'gone'}`); }, [local, session], () => { order.push('reload'); });
  expect(order).toEqual(['disconnect:1', 'reload']);
  expect(local.keys()).toEqual(['other-app.setting', 'youtube-gs-config']);
  expect(base.stores.posts.size + base.stores.pending.size).toBe(0);
  expect(session.keys()).toEqual(['other-app.session']);
});

test('a failing sign-out or a missing storage still resets', async () => {
  const local = seeded();
  let reloaded = false;
  await fullReset(() => { throw new Error('not connected'); }, [local, undefined], () => { reloaded = true; });
  expect(reloaded).toBe(true);
  expect(appKeys(local)).toEqual([]);
});
