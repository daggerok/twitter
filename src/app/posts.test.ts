/// <reference types="bun" />
/// <reference types="node" />
import { describe, expect, test } from 'bun:test';
import { cleanHandle, exportName, fullSize, isHandle } from './posts';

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
