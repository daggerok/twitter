/// <reference types="bun" />
/// <reference types="node" />
import { describe, expect, test } from 'bun:test';
import { EMPTY_TABLE, type TableState } from '../filters';
import { DEFAULT_SCALE_SLIDER, scaleFrom, sliderToScale, tableFrom } from './view';

describe('the stored view', () => {
  test('sliderToScale maps 0..100 to 70%..150%', () => {
    expect(sliderToScale(0)).toBeCloseTo(0.7);
    expect(sliderToScale(50)).toBeCloseTo(1.1);
    expect(sliderToScale(100)).toBeCloseTo(1.5);
  });
  test('scaleFrom: the stored number clamped to 0..100, the default when missing or not a number', () => {
    expect(scaleFrom(null)).toBe(DEFAULT_SCALE_SLIDER);
    expect(scaleFrom('abc')).toBe(DEFAULT_SCALE_SLIDER);
    expect(scaleFrom('30')).toBe(30);
    expect(scaleFrom('250')).toBe(100);
    expect(scaleFrom('-5')).toBe(0);
  });
  test('tableFrom: nothing stored gives the empty table', () => {
    expect(tableFrom({})).toEqual(EMPTY_TABLE);
  });
  test('tableFrom keeps known filters, sort and kinds, drops the rest', () => {
    const stored = {
      filters: { post: 'a*b', url: 42 },
      sort: { key: 'stats', dir: 'asc' },
      media: ['photo', 'sticker', '!gif'],
      types: ['reply', 'story'],
    } as unknown as Partial<TableState>;
    const t = tableFrom(stored);
    expect(t.filters).toEqual({ ...EMPTY_TABLE.filters, post: 'a*b' });
    expect(t.sort).toEqual({ key: 'stats', dir: 'asc' });
    expect(t.media).toEqual(['photo', '!gif']);
    expect(t.types).toEqual(['reply']);
  });
  test('tableFrom drops a sort of an unknown column or direction', () => {
    expect(tableFrom({ sort: { key: 'nope', dir: 'asc' } } as unknown as Partial<TableState>).sort).toEqual(EMPTY_TABLE.sort);
    expect(tableFrom({ sort: { key: 'url', dir: 'up' } } as unknown as Partial<TableState>).sort).toEqual(EMPTY_TABLE.sort);
  });
});
