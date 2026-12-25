/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import { scrollFadeEdges, stuckHeight } from './scroll-fade';

describe('scrollFadeEdges', () => {
  test('nothing hides at rest in a box that fits', () => {
    expect(scrollFadeEdges(0, 300, 300)).toEqual({ under: false, more: false });
  });
  test('top, middle and end of a long box', () => {
    expect(scrollFadeEdges(0, 300, 900)).toEqual({ under: false, more: true });
    expect(scrollFadeEdges(200, 300, 900)).toEqual({ under: true, more: true });
    expect(scrollFadeEdges(600, 300, 900)).toEqual({ under: true, more: false });
  });
  test('a rest of a pixel is the end', () => {
    expect(scrollFadeEdges(599.4, 300, 900)).toEqual({ under: true, more: false });
  });
});

describe('stuckHeight', () => {
  test('a table head stuck at the top', () => {
    expect(stuckHeight([{ top: 0, bottom: 48, at: 0 }])).toBe(48);
  });
  test('a pile of stuck parts, the next one still scrolls', () => {
    expect(stuckHeight([
      { top: 0, bottom: 30, at: 0 },
      { top: 30.4, bottom: 60, at: 30 },
      { top: 60, bottom: 88, at: 60 },
      { top: 88, bottom: 116, at: 88 },
      { top: 420, bottom: 450, at: 60 },
    ])).toBe(116);
  });
  test('nothing is stuck', () => {
    expect(stuckHeight([])).toBe(0);
    expect(stuckHeight([{ top: 200, bottom: 230, at: 0 }])).toBe(0);
  });
});
