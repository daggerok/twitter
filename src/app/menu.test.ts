/// <reference types="bun" />
/// <reference lib="esnext" />
import { describe, expect, test } from 'bun:test';
import { menuPlace, nextItem } from './menu';

const view = { width: 1000, height: 800 };
const size = { width: 220, height: 120 };

describe('menuPlace', () => {
  test('opens under the button, its left edge under the button', () => {
    expect(menuPlace({ left: 100, right: 136, top: 20, bottom: 56 }, size, view)).toEqual({ left: 100, top: 60 });
  });
  test('near the right edge of the window its right edge goes under the button (the toolbar Export)', () => {
    expect(menuPlace({ left: 900, right: 936, top: 20, bottom: 56 }, size, view)).toEqual({ left: 716, top: 60 });
  });
  test('a phone narrower than the menu: it stays inside the window margin', () => {
    expect(menuPlace({ left: 150, right: 186, top: 20, bottom: 56 }, size, { width: 230, height: 800 })).toEqual({ left: 8, top: 60 });
  });
  test('no room below: it opens above the button; no room above either: below', () => {
    expect(menuPlace({ left: 100, right: 136, top: 700, bottom: 736 }, size, view)).toEqual({ left: 100, top: 576 });
    expect(menuPlace({ left: 100, right: 136, top: 60, bottom: 96 }, size, { width: 1000, height: 200 })).toEqual({ left: 100, top: 100 });
  });
});

describe('nextItem', () => {
  test('the first arrow takes the first (down) or the last (up) item, then it goes round', () => {
    expect(nextItem(-1, 2, true)).toBe(0);
    expect(nextItem(-1, 2, false)).toBe(1);
    expect(nextItem(0, 2, true)).toBe(1);
    expect(nextItem(1, 2, true)).toBe(0);
    expect(nextItem(0, 2, false)).toBe(1);
    expect(nextItem(0, 0, true)).toBe(-1);
  });
});
