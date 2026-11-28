/// <reference types="bun" />
/// <reference types="node" />
import { describe, expect, test } from 'bun:test';
import { DEFAULTS, fromForm, normalize } from './settings';

describe('settings', () => {
  test('defaults for garbage, clamps, max >= min', () => {
    expect(normalize(undefined)).toEqual(DEFAULTS);
    expect(normalize({ v: 2, maxPosts: 'abc', maxMinutes: 999 })).toEqual({ ...DEFAULTS, maxMinutes: 999 });
    expect(normalize({ v: 2, maxPosts: 500 }).maxPosts).toBe(500);
    expect(normalize({ v: 2, watchEveryMin: 0 }).watchEveryMin).toBe(1);
    expect(normalize(undefined).watchEveryMin).toBe(10);
    // settings saved by 2.1.1 and earlier: the old limits are dropped, no limit by default
    expect(normalize({ maxPosts: 2000, maxMinutes: 15 })).toMatchObject({ v: 3, maxPosts: 0, maxMinutes: 0 });
    const s = normalize({ v: 2, delayMinMs: 5000, delayMaxMs: 1000, restMinSec: 30, restMaxSec: 1 });
    expect(s.delayMaxMs).toBe(5000);
    expect(s.restMaxSec).toBe(30);
    // a setting of older versions (withReplies: a read walks every tab now) is dropped without an error
    expect('withReplies' in normalize({ v: 2, withReplies: true })).toBe(false);
  });

  test('Save keeps the limits typed in the form (2.4.5 and earlier saved them as 0)', () => {
    const s = fromForm({ maxPosts: '500', maxMinutes: '30', delayMinMs: '2000', watchEveryMin: '' });
    expect([s.v, s.maxPosts, s.maxMinutes, s.delayMinMs, s.watchEveryMin]).toEqual([3, 500, 30, 2000, 1]);
    expect(normalize(s)).toEqual(s);
  });

  test('the tabs of a read: all three by default and for settings saved before, a choice kept in X\'s order', () => {
    expect(normalize(undefined).tabs).toEqual(['posts', 'replies', 'reposts']);
    // saved by 2.7.0 (v 2, no tabs): the limits stay, the tabs are the default
    expect(normalize({ v: 2, maxPosts: 500 })).toMatchObject({ v: 3, maxPosts: 500, tabs: ['posts', 'replies', 'reposts'] });
    expect(normalize({ v: 3, tabs: ['reposts', 'media', 'posts'] }).tabs).toEqual(['posts', 'reposts']);
    expect(normalize({ v: 3, tabs: [] }).tabs).toEqual(['posts', 'replies', 'reposts']);
    expect(fromForm({ maxPosts: '0' }, ['replies']).tabs).toEqual(['replies']);
  });
});
