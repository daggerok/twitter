/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { ARROW_INSET, bubbleSpot } from './update-bubble';

test('the update bubble points its arrow at 👀 and never leaves the navbar box', () => {
  // a wide navbar, 👀 near its right end: the arrow 24 px in from the bubble's right edge, under the eye's middle
  const wide = bubbleSpot({ boxLeft: 24, boxWidth: 1400, bubbleWidth: 320, anchor: { left: 1250, width: 36 } });
  expect(wide.arrow).toBe(ARROW_INSET);
  expect(1400 - wide.right - wide.arrow).toBe(1250 + 18 - 24); // the arrow's middle = the eye's middle
  // ☰ at the left end of a phone navbar: the bubble stops at the box's left edge, the arrow moves to the anchor
  const phone = bubbleSpot({ boxLeft: 16, boxWidth: 343, bubbleWidth: 320, anchor: { left: 20, width: 36 } });
  expect(phone.right).toBe(343 - 320);
  expect(343 - phone.right - phone.arrow).toBe(20 + 18 - 16);
  // the anchor at the very right end: the bubble is flush with the box's right edge
  expect(bubbleSpot({ boxLeft: 0, boxWidth: 800, bubbleWidth: 320, anchor: { left: 790, width: 36 } })).toEqual({ right: 0, arrow: 14 }); // the arrow stays on the bubble
  // no anchor drawn: the right end, the arrow at its usual place
  expect(bubbleSpot({ boxLeft: 0, boxWidth: 800, bubbleWidth: 320, anchor: null })).toEqual({ right: 0, arrow: ARROW_INSET });
});
