/// <reference lib="esnext" />
// =========================================================================
// One read covers the profile tabs (owner 2026-11-28: one Read like fidelity-accounts, and "all three" when asked which
// tabs it walks). Since Nov 2026 X keeps Posts, Replies and Reposts as three timelines, so a read is a plan: the tab on
// screen first, then the others, each read down to its own frontier. The plan lives in Tampermonkey storage because the
// script opens the next tab with a page load (the first page of a profile tab comes in the HTML, ssr.ts) and starts
// again there; the fidelity-accounts trip (its TRIP_KEY) works the same way. Pure rules, main.ts walks the plan.
// =========================================================================
import { sameHandle, type ProfileTab } from '../../shared/post';
import type { RunMode, StopReason } from './gm';

export const PLAN_KEY = 'xsync.plan';
/** A plan nobody continued for this long is forgotten: the tab was closed on the way, the next visit must not start reading by itself. */
export const PLAN_MAX_AGE_MS = 10 * 60_000;

export type PlanTab = 'posts' | 'replies' | 'reposts';
export const PLAN_TABS: PlanTab[] = ['posts', 'replies', 'reposts'];
export const isPlanTab = (t: unknown): t is PlanTab => t === 'posts' || t === 'replies' || t === 'reposts';

export type ReadPlan = {
  handle: string;
  tabs: PlanTab[];        // still to read, the first one is the tab being read
  mode: RunMode;          // what the owner asked for; each tab still falls to a full run when the sheet has none of it
  auto: boolean;          // started by Watch
  at: number;             // ms of the last step
  // sums over the tabs already read, for the one notification at the end
  posts: number;
  inserted: number;
  updated: number;
  read: PlanTab[];        // tabs finished, in order
};

const SUB: Record<PlanTab, string> = { posts: '', replies: '/with_replies', reposts: '/reposts' };
export const pathOf = (handle: string, tab: PlanTab): string => `/${handle}${SUB[tab]}`;
export const TAB_NAME: Record<PlanTab, string> = { posts: 'Posts', replies: 'Replies', reposts: 'Reposts' };

/**
 * A new plan: the tab on screen first, then the other wanted ones in X's order. null when the tab on screen is not one
 * the owner wants read (Media, Articles, or a tab switched off in ⚙): then only that page is read, as before.
 */
export function startPlan(handle: string, current: ProfileTab, wanted: readonly PlanTab[], mode: RunMode, auto: boolean, now: number): ReadPlan | null {
  if (!isPlanTab(current) || wanted.indexOf(current) < 0) return null;
  const rest = PLAN_TABS.filter((t) => t !== current && wanted.indexOf(t) >= 0);
  return { handle, tabs: [current, ...rest], mode, auto, at: now, posts: 0, inserted: 0, updated: 0, read: [] };
}

/** The stored plan when it is well formed, young and for this account; else null. */
export function freshPlan(raw: unknown, handle: string, now: number): ReadPlan | null {
  const p = raw as Partial<ReadPlan> | null;
  if (!p || typeof p !== 'object' || typeof p.handle !== 'string' || !Array.isArray(p.tabs) || typeof p.at !== 'number') return null;
  if (!sameHandle(p.handle, handle) || !(now - p.at >= 0 && now - p.at < PLAN_MAX_AGE_MS)) return null;
  const tabs = p.tabs.filter(isPlanTab);
  if (!tabs.length) return null;
  return {
    handle: p.handle, tabs, mode: p.mode === 'full' ? 'full' : 'incremental', auto: p.auto === true, at: p.at,
    posts: Number(p.posts) || 0, inserted: Number(p.inserted) || 0, updated: Number(p.updated) || 0, read: Array.isArray(p.read) ? p.read.filter(isPlanTab) : [],
  };
}

export type TabResult = { tab: ProfileTab; stop: StopReason; posts: number; inserted: number; updated: number; failed: boolean };

/**
 * After one tab: the plan with that tab done and its numbers added, and the tab to open next. The walk goes on only
 * after a tab that was read to its frontier or its end; Stop, another page, a limit or an error end the whole read
 * (`next` null), and the sums still say what was read.
 */
export function afterTab(plan: ReadPlan, r: TabResult, now: number): { plan: ReadPlan; next: PlanTab | null } {
  const done = plan.tabs[0] === r.tab;
  const summed: ReadPlan = {
    ...plan, at: now,
    posts: plan.posts + r.posts, inserted: plan.inserted + r.inserted, updated: plan.updated + r.updated,
    tabs: done ? plan.tabs.slice(1) : plan.tabs,
    read: done && isPlanTab(r.tab) ? plan.read.concat(r.tab) : plan.read,
  };
  const goOn = done && !r.failed && (r.stop === 'caught_up' || r.stop === 'end_of_timeline') && summed.tabs.length > 0;
  return { plan: summed, next: goOn ? summed.tabs[0] : null };
}
