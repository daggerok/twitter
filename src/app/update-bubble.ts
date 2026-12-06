/// <reference lib="esnext" />
// The script update message under 👀 (owner 2026-12-05: "I want to see like a message from eye where we will see that
// there are new version of script is available and it should stay visible util we install it"): where it sits under
// the navbar. ui/ScriptUpdateBubble.tsx of this repo draws it (pattern .claude/docs/patterns/tampermonkey-userscript, "Update message under 👀")

/** how far the arrow's middle stays from the bubble's right edge when there is room */
export const ARROW_INSET = 24;
/** the arrow keeps this far from the bubble's corners */
const ARROW_EDGE = 14;

/**
 * The bubble's right offset inside the navbar box and its arrow's middle from the bubble's right edge, so the arrow
 * points at the anchor (👀, or ☰ on a phone where 👀 is folded away). The bubble never leaves the box: near the box's
 * left edge it stops and the arrow slides along it. Without an anchor it sits at the right end
 */
export function bubbleSpot(s: { boxLeft: number; boxWidth: number; bubbleWidth: number; anchor: { left: number; width: number } | null }): { right: number; arrow: number } {
  if (!s.anchor) return { right: 0, arrow: ARROW_INSET };
  const middle = s.anchor.left + s.anchor.width / 2 - s.boxLeft; // the anchor's middle from the box's left edge
  const most = Math.max(0, s.boxWidth - s.bubbleWidth);
  const right = Math.min(most, Math.max(0, s.boxWidth - (middle + ARROW_INSET)));
  const arrow = Math.min(s.bubbleWidth - ARROW_EDGE, Math.max(ARROW_EDGE, s.boxWidth - right - middle));
  return { right, arrow };
}
