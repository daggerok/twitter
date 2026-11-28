/// <reference lib="esnext" />
import { gmGet, gmSet, KEYS } from './gm';
import { isPlanTab, PLAN_TABS, type PlanTab } from './plan';

export type Settings = {
  v: number;             // settings version: 2 made the limits off by default (0 = no limit), 3 added the tabs of a read
  tabs: PlanTab[];       // the profile tabs one read walks (plan.ts); all three by default (owner 2026-11-28)
  maxPosts: number;      // stop a run at this many posts seen, 0 = never (the owner stops it, or the timeline ends)
  maxMinutes: number;    // stop a run after this many minutes, 0 = never
  delayMinMs: number;    // wait between scrolls, random in [min, max]
  delayMaxMs: number;
  restEvery: number;     // every N scrolls pause for restMinSec..restMaxSec seconds
  restMinSec: number;
  restMaxSec: number;
  idleScrolls: number;   // stop after this many scrolls without a new post
  watchEveryMin: number; // Watch: reload the profile and sync the new posts every N minutes
  withReplies: boolean;  // the viewer opens /with_replies instead of the posts tab
};

export const DEFAULTS: Settings = {
  v: 3,
  tabs: PLAN_TABS,
  maxPosts: 0,
  maxMinutes: 0,
  delayMinMs: 1500,
  delayMaxMs: 4000,
  restEvery: 20,
  restMinSec: 5,
  restMaxSec: 12,
  idleScrolls: 8,
  watchEveryMin: 10,
  withReplies: false,
};

const clampNum = (v: unknown, min: number, max: number, fallback: number): number => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

export function normalize(raw: unknown): Settings {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<Record<keyof Settings, unknown>>;
  // settings saved before v2 carried the old limits (2000 posts, 15 minutes): those become "no limit"
  const old = r.v !== 2 && r.v !== 3;
  // settings saved before v3 carry no tabs: all three; a saved choice is kept in X's order, an empty one means the default
  const picked = Array.isArray(r.tabs) ? PLAN_TABS.filter((t) => (r.tabs as unknown[]).filter(isPlanTab).indexOf(t) >= 0) : [];
  const s: Settings = {
    v: 3,
    tabs: picked.length ? picked : PLAN_TABS.slice(),
    maxPosts: old ? DEFAULTS.maxPosts : clampNum(r.maxPosts, 0, 1_000_000, DEFAULTS.maxPosts),
    maxMinutes: old ? DEFAULTS.maxMinutes : clampNum(r.maxMinutes, 0, 100_000, DEFAULTS.maxMinutes),
    delayMinMs: clampNum(r.delayMinMs, 500, 60_000, DEFAULTS.delayMinMs),
    delayMaxMs: clampNum(r.delayMaxMs, 500, 60_000, DEFAULTS.delayMaxMs),
    restEvery: clampNum(r.restEvery, 1, 1000, DEFAULTS.restEvery),
    restMinSec: clampNum(r.restMinSec, 0, 600, DEFAULTS.restMinSec),
    restMaxSec: clampNum(r.restMaxSec, 0, 600, DEFAULTS.restMaxSec),
    idleScrolls: clampNum(r.idleScrolls, 2, 100, DEFAULTS.idleScrolls),
    watchEveryMin: clampNum(r.watchEveryMin, 1, 1440, DEFAULTS.watchEveryMin),
    withReplies: r.withReplies === true,
  };
  if (s.delayMaxMs < s.delayMinMs) s.delayMaxMs = s.delayMinMs;
  if (s.restMaxSec < s.restMinSec) s.restMaxSec = s.restMinSec;
  return s;
}

/** The settings form's values (text of each number field) to settings of the current version: the limits typed are kept. */
export function fromForm(values: Record<string, string>, withReplies: boolean, tabs: readonly string[] = PLAN_TABS): Settings {
  const next: Record<string, unknown> = { v: 3, withReplies, tabs };
  Object.entries(values).forEach(([k, v]) => { next[k] = Number(v); });
  return normalize(next);
}

export const loadSettings = (): Settings => normalize(gmGet(KEYS.settings, DEFAULTS));
export const saveSettings = (s: Settings): void => gmSet(KEYS.settings, normalize(s));
