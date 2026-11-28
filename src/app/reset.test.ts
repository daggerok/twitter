/// <reference types="bun" />
/// <reference lib="esnext" />
// copy of fidelity-accounts src/viewer/app/reset.test.ts, adapted: a Map-backed Storage instead of happy-dom, twitter's keys
import { expect, test } from 'bun:test';
import { appKeys, fullReset, resetView, VIEW_KEYS } from './reset';

class MemoryStorage implements Storage {
  private m = new Map<string, string>();
  get length(): number { return this.m.size; }
  key(i: number): string | null { return Array.from(this.m.keys())[i] ?? null; }
  getItem(k: string): string | null { return this.m.get(k) ?? null; }
  setItem(k: string, v: string): void { this.m.set(k, v); }
  removeItem(k: string): void { this.m.delete(k); }
  clear(): void { this.m.clear(); }
  keys(): string[] { return Array.from(this.m.keys()).sort(); }
}

// every app on daggerok.github.io shares one localStorage (one origin): 'youtube-gs-config' and 'other-app.setting'
// stand for a neighbour's keys that a reset of this app must never touch
const SEED = ['twitter-gs-config', 'twitter-current', 'twitter-posts-fixtureacc', 'twitter-theme', 'twitter-lang', 'twitter-filters', 'twitter-scale',
  'twitter-panel-setup', 'twitter-panel-log', 'twitter-settings-sections', 'xsync-google-token', 'youtube-gs-config', 'other-app.setting'];
const seeded = (): MemoryStorage => { const s = new MemoryStorage(); SEED.forEach((k) => s.setItem(k, '1')); return s; };

test('Reset clears the look and the choices, never the setup, the posts copies or a neighbour app key', () => {
  const s = seeded();
  let reloaded = false;
  resetView(s, () => { reloaded = true; });
  expect(reloaded).toBe(true);
  expect(s.keys()).toEqual(['other-app.setting', 'twitter-current', 'twitter-gs-config', 'twitter-posts-fixtureacc', 'xsync-google-token', 'youtube-gs-config']);
  expect(VIEW_KEYS).not.toContain('twitter-gs-config');
});

test('Full reset signs out of Google first, then clears every key of this app in both storages, a neighbour keeps its keys', () => {
  const local = seeded();
  const session = new MemoryStorage();
  session.setItem('twitter-setup-later', '1');
  session.setItem('other-app.session', '1');
  const order: string[] = [];
  fullReset(() => { order.push(`disconnect:${local.getItem('xsync-google-token') ?? 'gone'}`); }, [local, session], () => { order.push('reload'); });
  expect(order).toEqual(['disconnect:1', 'reload']);
  expect(local.keys()).toEqual(['other-app.setting', 'youtube-gs-config']);
  expect(session.keys()).toEqual(['other-app.session']);
});

test('a failing sign-out or a missing storage still resets', () => {
  const local = seeded();
  let reloaded = false;
  fullReset(() => { throw new Error('not connected'); }, [local, undefined], () => { reloaded = true; });
  expect(reloaded).toBe(true);
  expect(appKeys(local)).toEqual([]);
});
