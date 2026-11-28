/// <reference lib="esnext" />
import { useEffect, useRef, useState } from 'react';

const PREVIEW_DELAY_MS = 1000;

/**
 * Hover preview while 🖼 media is off: the mouse rests a second on the media badge (or the "media only" note) and a
 * floating box shows the photos, videos and gifs of that post; it goes when the mouse leaves.
 */
export function useHoverPreview() {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const timer = useRef(0);
  const enter = (e: { clientX: number; clientY: number }) => {
    const x = e.clientX; const y = e.clientY;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAt({ x, y }), PREVIEW_DELAY_MS);
  };
  const leave = () => { window.clearTimeout(timer.current); setAt(null); };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return { at, enter, leave };
}
