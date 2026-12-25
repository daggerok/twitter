/// <reference lib="dom" />
/// <reference lib="esnext" />

// ============================================================================
// Content fades out softly where it scrolls under a still edge (workspace pattern scroll-edge-fade, owner 2026-12-25).
// A box that scrolls inside a card or a window is masked itself (index.css, [data-scroll-fade]): any background behind it
// fits. The page itself gets strips instead, under the sticky panel and above the fixed footer ([data-page-fade],
// [data-page-foot]). The marks are set on the elements, a scroll renders nothing in React.
// ============================================================================

/** Which edges of a box hide something: a scroll lands on whole pixels, so a rest of a pixel is the end. */
export function scrollFadeEdges(top: number, view: number, full: number): { under: boolean; more: boolean } {
  return { under: top > 1, more: full - view - top > 1 };
}

/** A sticky part of the box: where it is, and the `top` it sticks at (both from the top of the box). */
export interface StuckPart { top: number; bottom: number; at: number }

/** The height taken by the parts that are really stuck right now: the table head. */
export function stuckHeight(parts: StuckPart[]): number {
  return parts.reduce((max, p) => (Math.abs(p.top - p.at) < 1.5 ? Math.max(max, p.bottom) : max), 0);
}

// a head can be sticky as a whole or cell by cell; [data-scroll-head] marks any other sticky head inside the box
const STICKY_PARTS = ':scope > table > thead, :scope > table > thead > tr > th:first-child, [data-scroll-head]';

function stuckParts(box: HTMLElement): StuckPart[] {
  const zero = box.getBoundingClientRect().top + box.clientTop;
  return Array.from(box.querySelectorAll<HTMLElement>(STICKY_PARTS)).flatMap((el) => {
    const style = getComputedStyle(el);
    if (style.position !== 'sticky' || style.top === 'auto') return [];
    const r = el.getBoundingClientRect();
    return [{ top: r.top - zero, bottom: r.bottom - zero, at: parseFloat(style.top) || 0 }];
  });
}

function mark(box: HTMLElement): void {
  const style = getComputedStyle(box);
  // a box that scrolls only on some widths lies open on the others
  const scrolls = style.display !== 'contents' && style.overflowY !== 'visible';
  const { under, more } = scrollFadeEdges(box.scrollTop, box.clientHeight, box.scrollHeight);
  const px = (value: string): number => parseFloat(value) || 0;
  const set = (name: string, value: number): void => {
    const text = `${Math.max(0, value)}px`;
    if (box.style.getPropertyValue(name) !== text) box.style.setProperty(name, text);
  };
  set('--stuck-head', scrolls && under ? stuckHeight(stuckParts(box)) : 0);
  // the scrollbars of the box stay sharp
  set('--stuck-foot', box.offsetHeight - box.clientHeight - px(style.borderTopWidth) - px(style.borderBottomWidth));
  set('--bar-w', box.offsetWidth - box.clientWidth - px(style.borderLeftWidth) - px(style.borderRightWidth));
  box.toggleAttribute('data-under', scrolls && under);
  box.toggleAttribute('data-more', scrolls && more);
}

/** Keeps the fade of one box true while it scrolls and while its content changes. As a ref: `ref={watchScrollFade}`, or from an effect. */
export function watchScrollFade(box: HTMLElement | null): (() => void) | undefined {
  if (!box) return undefined;
  let frame = 0;
  const read = (): void => mark(box);
  const later = (): void => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; read(); }); };
  const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(later);
  const watchSizes = (): void => { sizes?.observe(box); for (const child of Array.from(box.children)) sizes?.observe(child); };
  // rows that come and go, and a part that becomes sticky by its class after the scroll
  const changes = typeof MutationObserver === 'undefined' ? null : new MutationObserver((list) => {
    if (list.some((m) => m.type === 'childList' && m.target === box)) watchSizes();
    later();
  });
  box.setAttribute('data-scroll-fade', '');
  box.addEventListener('scroll', read, { passive: true });
  window.addEventListener('resize', later);
  // a card or rows that slide in make the box longer for a moment, and no size changes when they land
  box.addEventListener('animationend', later);
  box.addEventListener('transitionend', later);
  watchSizes();
  changes?.observe(box, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  read();
  return () => {
    if (frame) cancelAnimationFrame(frame);
    box.removeEventListener('scroll', read);
    box.removeEventListener('animationend', later);
    box.removeEventListener('transitionend', later);
    window.removeEventListener('resize', later);
    sizes?.disconnect();
    changes?.disconnect();
  };
}

/** The strips of the page: under the sticky panel while the page is scrolled under it, above the fixed footer while there is more below. */
export function watchPageFade(bar: HTMLElement | null, foot: HTMLElement | null): () => void {
  const read = (): void => {
    const html = document.documentElement;
    const { under, more } = scrollFadeEdges(window.scrollY, window.innerHeight, html.scrollHeight);
    // a panel with something above it sticks a little later than the page starts to scroll
    bar?.toggleAttribute('data-under', under && bar.getBoundingClientRect().top <= 1);
    foot?.toggleAttribute('data-more', more);
  };
  const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(read);
  sizes?.observe(document.body);
  window.addEventListener('scroll', read, { passive: true });
  window.addEventListener('resize', read);
  read();
  return () => {
    sizes?.disconnect();
    window.removeEventListener('scroll', read);
    window.removeEventListener('resize', read);
  };
}

/** As refs: `ref={watchPagePanel}` on the sticky panel, `ref={watchPageFoot}` on the fixed footer (one function for good, React does not attach it again on every draw). */
export const watchPagePanel = (panel: HTMLElement | null): (() => void) | undefined => (panel ? watchPageFade(panel, null) : undefined);
export const watchPageFoot = (foot: HTMLElement | null): (() => void) | undefined => (foot ? watchPageFade(null, foot) : undefined);
