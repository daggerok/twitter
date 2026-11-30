/// <reference lib="esnext" />
// A control pressed with the mouse or a finger does not keep the focus (owner 2026-11-30: after Esc closed the video
// window the media icon of the row had the browser's focus ring, "please do not select any items like so on the site").
// The browser draws that ring on the still focused button at the next key press (Esc, an arrow). Someone who walks the
// page with Tab keeps the focus and its ring: a click made by Enter or Space has detail 0 and is left alone.

/** true = this click leaves the focus on nothing: a pointer click (`detail` > 0) on a button, link or summary; fields keep it */
export function dropsFocus(tag: string, role: string | null, detail: number): boolean {
  if (detail <= 0) return false;
  const name = tag.toLowerCase();
  return name === 'button' || name === 'a' || name === 'summary' || role === 'button';
}

/** listens on the whole page; returns the function that stops it */
export function quietPointerFocus(): () => void {
  const onClick = (e: MouseEvent) => {
    const a = document.activeElement;
    if (a instanceof HTMLElement && dropsFocus(a.tagName, a.getAttribute('role'), e.detail)) a.blur();
  };
  document.addEventListener('click', onClick);
  return () => document.removeEventListener('click', onClick);
}
