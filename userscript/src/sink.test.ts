/// <reference types="bun" />
/// <reference lib="esnext" />
import { describe, expect, test } from 'bun:test';
import { samplePost } from '../../shared/post.test';
import { pickFrontier, sheetFrontier, unfinishedAfter } from './sink';

describe('where an incremental run stops', () => {
  test('the viewer\'s id of the tab wins, the own memory serves when the viewer has none', () => {
    expect(pickFrontier('posts', { posts: '500', replies: '400', all: '500' }, '900', '')).toBe('500');
    expect(pickFrontier('posts', null, '900', '')).toBe('900');
    expect(pickFrontier('all', { all: '500' }, '', '')).toBe('500');
  });

  test('a tab the sheet has nothing of is read in full, never stopped at another tab\'s newest id', () => {
    // posts stored, no replies yet: the first run on Replies must not stop at the first reply older than the newest post
    expect(pickFrontier('replies', { posts: '500', replies: '', reposts: '', all: '500' }, '', '')).toBe('');
  });

  test('a run that was stopped is finished by the next one', () => {
    // 120 new posts above 500, Stop after 40: the sheet's newest row is now 620, the next run still heads for 500
    const left = unfinishedAfter('incremental', 'stopped', '500', '');
    expect(left).toBe('500');
    expect(pickFrontier('posts', { posts: '620', all: '620' }, '620', left)).toBe('500');
    // it gets there: nothing is left, the sheet's id is used again
    expect(unfinishedAfter('incremental', 'caught_up', '500', left)).toBe('');
    expect(pickFrontier('posts', { posts: '620', all: '620' }, '620', '')).toBe('620');
  });

  test('left the tab or failed counts as unfinished, a stopped full run keeps what was left before, the end clears it', () => {
    expect(unfinishedAfter('incremental', 'left_profile', '500', '')).toBe('500');
    expect(unfinishedAfter('full', 'stopped', '', '500')).toBe('500');
    expect(unfinishedAfter('full', 'end_of_timeline', '', '500')).toBe('');
    // a lower frontier from the sheet (a hole to refill) is never raised by the unfinished one
    expect(pickFrontier('posts', { posts: '300' }, '', '500')).toBe('300');
  });
});

describe('one Read button: the sheet decides how far a read goes', () => {
  const now = Date.parse('2026-11-28T12:00:00.000Z');
  const row = (id: string, type: 'post' | 'reply' | 'repost', handle = 'Acc') => samplePost({ id, type, handle, created_at: '2026-11-20T00:00:00.000Z' });
  test('an empty or deleted tab is read in full, whatever was read before', () => {
    expect(sheetFrontier('Acc', 'posts', [], '', now)).toBe('');
    expect(sheetFrontier('Acc', 'posts', [], '500', now)).toBe('');
  });
  test('a tab with rows is read down to its newest row of that profile tab', () => {
    const rows = [row('300', 'post'), row('400', 'reply'), row('500', 'post'), row('450', 'repost')];
    expect(['posts', 'replies', 'reposts'].map((t) => sheetFrontier('acc', t as 'posts', rows, '', now))).toEqual(['500', '400', '450']);
    // posts stored, no reposts yet: the Reposts tab is read in full
    expect(sheetFrontier('Acc', 'reposts', [row('300', 'post')], '', now)).toBe('');
  });
  test('rows of another author do not count, an unfinished run is finished', () => {
    expect(sheetFrontier('Acc', 'posts', [row('900', 'post', 'Other'), row('300', 'post')], '', now)).toBe('300');
    expect(sheetFrontier('Acc', 'posts', [row('620', 'post'), row('300', 'post')], '500', now)).toBe('500');
  });
});
