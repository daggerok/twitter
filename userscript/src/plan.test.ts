/// <reference types="bun" />
/// <reference lib="esnext" />
import { describe, expect, test } from 'bun:test';
import { afterTab, freshPlan, pathOf, PLAN_TABS, startPlan, type ReadPlan, type TabResult } from './plan';

const now = 1_800_000_000_000;
const result = (over: Partial<TabResult>): TabResult => ({ tab: 'posts', stop: 'caught_up', posts: 20, inserted: 3, updated: 17, failed: false, ...over });

describe('one read walks the profile tabs', () => {
  test('the tab on screen first, then the other wanted ones in X\'s order', () => {
    expect(startPlan('Acc', 'posts', PLAN_TABS, 'incremental', false, now)?.tabs).toEqual(['posts', 'replies', 'reposts']);
    expect(startPlan('Acc', 'replies', PLAN_TABS, 'incremental', false, now)?.tabs).toEqual(['replies', 'posts', 'reposts']);
    expect(startPlan('Acc', 'reposts', ['posts', 'reposts'], 'full', true, now)).toMatchObject({ tabs: ['reposts', 'posts'], mode: 'full', auto: true });
  });
  test('a tab that is not wanted, or Media, is read alone: no plan', () => {
    expect(startPlan('Acc', 'all', PLAN_TABS, 'incremental', false, now)).toBeNull();
    expect(startPlan('Acc', 'reposts', ['posts', 'replies'], 'incremental', false, now)).toBeNull();
  });
  test('paths of the tabs', () => {
    expect(PLAN_TABS.map((t) => pathOf('Some_One', t))).toEqual(['/Some_One', '/Some_One/with_replies', '/Some_One/reposts']);
  });

  test('a tab read to its frontier or its end opens the next one, the last one ends the read with the sums', () => {
    const plan = startPlan('Acc', 'posts', PLAN_TABS, 'incremental', false, now) as ReadPlan;
    const a = afterTab(plan, result({ tab: 'posts' }), now + 1);
    expect([a.next, a.plan.tabs, a.plan.read, a.plan.at]).toEqual(['replies', ['replies', 'reposts'], ['posts'], now + 1]);
    const b = afterTab(a.plan, result({ tab: 'replies', stop: 'end_of_timeline', posts: 5, inserted: 5, updated: 0 }), now + 2);
    expect(b.next).toBe('reposts');
    const c = afterTab(b.plan, result({ tab: 'reposts', posts: 1, inserted: 0, updated: 1 }), now + 3);
    expect([c.next, c.plan.tabs, c.plan.read, c.plan.posts, c.plan.inserted, c.plan.updated]).toEqual([null, [], ['posts', 'replies', 'reposts'], 26, 8, 18]);
  });
  test('Stop, another page, a limit or a failed write end the whole read, the numbers so far are kept', () => {
    const plan = startPlan('Acc', 'posts', PLAN_TABS, 'incremental', false, now) as ReadPlan;
    expect(afterTab(plan, result({ stop: 'stopped' }), now).next).toBeNull();
    expect(afterTab(plan, result({ stop: 'left_profile' }), now).next).toBeNull();
    expect(afterTab(plan, result({ stop: 'max_posts' }), now).next).toBeNull();
    const failed = afterTab(plan, result({ failed: true }), now);
    expect([failed.next, failed.plan.posts]).toEqual([null, 20]);
    // a result for a tab the plan is not on (X navigated meanwhile) never advances it
    expect(afterTab(plan, result({ tab: 'replies' }), now)).toMatchObject({ next: null, plan: { tabs: ['posts', 'replies', 'reposts'] } });
  });

  test('the stored plan is continued only for the same account and within ten minutes', () => {
    const plan = startPlan('Acc', 'posts', PLAN_TABS, 'incremental', false, now) as ReadPlan;
    expect(freshPlan(plan, 'acc', now + 60_000)?.tabs).toEqual(['posts', 'replies', 'reposts']);
    expect(freshPlan(plan, 'Other', now + 60_000)).toBeNull();
    expect(freshPlan(plan, 'Acc', now + 10 * 60_000)).toBeNull();
    expect(freshPlan(plan, 'Acc', now - 1)).toBeNull();
    expect(freshPlan({ ...plan, tabs: ['media'] }, 'Acc', now)).toBeNull();
    expect(freshPlan('x', 'Acc', now)).toBeNull();
  });
});
