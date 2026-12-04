/// <reference lib="esnext" />
// The pure rules of the menu under an icon button (src/ui/MenuButton.tsx): where it opens and which item the arrows reach.

export type Box = { left: number; right: number; top: number; bottom: number };

/** The top left corner of a menu of `size` opened under `button` (fixed, in window pixels): its left edge under the
 * button's, or its right edge under the button's when it would leave the window, never past the `margin`; above the
 * button when it does not fit below and does above */
export function menuPlace(button: Box, size: { width: number; height: number }, view: { width: number; height: number }, gap = 4, margin = 8): { left: number; top: number } {
  let left = button.left;
  if (left + size.width > view.width - margin) left = button.right - size.width;
  left = Math.max(margin, Math.min(left, view.width - margin - size.width));
  let top = button.bottom + gap;
  const above = button.top - gap - size.height;
  if (top + size.height > view.height - margin && above >= margin) top = above;
  return { left: Math.round(left), top: Math.round(top) };
}

/** The item ArrowDown (`down`) or ArrowUp moves to from `at` (-1 = none yet: the first or the last), round the list */
export function nextItem(at: number, count: number, down: boolean): number {
  if (count <= 0) return -1;
  if (at < 0 || at >= count) return down ? 0 : count - 1;
  return (at + (down ? 1 : count - 1)) % count;
}
