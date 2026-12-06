/// <reference lib="esnext" />
// copy of accounts src/viewer/ui/ScriptUpdateBubble.tsx (.claude/docs/patterns/tampermonkey-userscript "Update message
// under 👀"), adapted: this toolbar has no ☰ fold, so the arrow always points at 👀; the 🔔 popups live in the sticky
// toolbar box ([data-notices-box]), which gets --notices-top (index.css .notices)
// A newer script than the installed one (owner 2026-12-05: "a message from eye ... that there are new version of script
// is available and it should stay visible util we install it"): no ✕, it goes away once the page sees the new version
import * as React from 'react';
import { useLayoutEffect, useRef, useState } from 'react';
import { USERSCRIPT_URL } from '../app/config';
import { t } from '../app/i18n';
import { bubbleSpot } from '../app/update-bubble';
import { isOlder } from '../app/version';

/** 👀 when it is drawn */
function anchorOf(): HTMLElement | null {
  const eye = document.querySelector<HTMLElement>('[data-watch-x]');
  return eye && eye.getBoundingClientRect().width > 0 ? eye : null;
}

export function ScriptUpdateBubble({ installed, served }: { installed: string | null; served: string }) {
  const due = isOlder(installed, served);
  const ref = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState(() => bubbleSpot({ boxLeft: 0, boxWidth: 0, bubbleWidth: 0, anchor: null }));
  useLayoutEffect(() => {
    const el = ref.current;
    const box = el?.offsetParent instanceof HTMLElement ? el.offsetParent : null;
    if (!due || !el || !box) return undefined;
    const host = box.closest<HTMLElement>('[data-notices-box]') ?? box;
    const place = () => {
      const b = box.getBoundingClientRect();
      const a = anchorOf()?.getBoundingClientRect();
      const next = bubbleSpot({ boxLeft: b.left, boxWidth: b.width, bubbleWidth: el.offsetWidth, anchor: a ? { left: a.left, width: a.width } : null });
      setSpot((s) => (s.right === next.right && s.arrow === next.arrow ? s : next));
      host.style.setProperty('--notices-top', `${Math.round(el.getBoundingClientRect().bottom - host.getBoundingClientRect().top) + 8}px`);
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(box);
    ro.observe(el);
    window.addEventListener('resize', place);
    return () => { ro.disconnect(); window.removeEventListener('resize', place); host.style.removeProperty('--notices-top'); };
  }, [due]);
  if (!due) return null;
  return (
    <div ref={ref} role="status" data-script-update={served}
      className="absolute top-full z-[60] -mt-2 w-[min(20rem,100%)] rounded-2xl border border-blue-300 bg-white px-4 py-3 text-sm text-slate-700 shadow-lg dark:border-blue-500/50 dark:bg-slate-900 dark:text-slate-200"
      style={{ right: spot.right }}>
      <span aria-hidden="true" data-script-update-arrow className="absolute -top-[7px] h-3 w-3 rotate-45 border-l border-t border-blue-300 bg-white dark:border-blue-500/50 dark:bg-slate-900" style={{ right: spot.arrow - 6 }} />
      <p className="m-0 font-semibold text-slate-900 dark:text-white">{t('Script {version} is out', { version: served })}</p>
      <p className="m-0 mt-1">{t('Installed: {installed}. Install the new one, then reload this page: this message stays until then', { installed: installed ?? '' })}</p>
      <a href={USERSCRIPT_URL} data-update-hint className="mt-2 inline-block rounded-full border border-blue-300 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700 dark:border-blue-500/40 dark:bg-blue-500/10 dark:text-blue-300">{t('Install {version}', { version: served })}</a>
    </div>
  );
}
