/// <reference lib="esnext" />
// An icon button that opens a short list of actions under itself (the Export of the feed: CSV or JSON). The idea of
// fidelity-accounts src/viewer/ui/MenuButton.tsx (`icon` prop), adapted: the toolbar's `tb` look (`on` while open, like
// ⚙️ and the log), the list drawn into document.body with a fixed place (src/app/menu.ts), so the slide panels of
// ⚙️ Settings never clip it and the button stays a direct child of the toolbar grid.
// The button toggles it; a pick, a click elsewhere, a scroll, Esc close it; ArrowDown and ArrowUp walk the items. The focus
// goes back to the button only when the keys opened it (no ring after a mouse click, src/app/focus.ts)
import * as React from 'react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { menuPlace, nextItem } from '../app/menu';

export interface MenuItem { key: string; label: string; hint?: string }

export function MenuButton({ icon, title, items, onPick, name, disabled = false }: {
  icon: React.ReactNode; title: string; items: MenuItem[]; onPick: (key: string) => void; name: string; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const byKeys = useRef(false);

  const close = (focus: boolean) => {
    setOpen(false);
    setAt(null);
    if (focus) button.current?.focus();
  };

  useLayoutEffect(() => {
    if (!open || !button.current || !menu.current) return;
    const m = menu.current.getBoundingClientRect();
    setAt(menuPlace(button.current.getBoundingClientRect(), { width: m.width, height: m.height }, { width: window.innerWidth, height: window.innerHeight }));
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const away = (e: MouseEvent) => {
      const n = e.target as Node;
      if (!button.current?.contains(n) && !menu.current?.contains(n)) close(false);
    };
    // window capture runs first: Esc closes only the menu, never the ⚙️ panel or a 🔔 popup under it
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(byKeys.current); return; }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      const list = Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
      list[nextItem(list.indexOf(document.activeElement as HTMLButtonElement), list.length, e.key === 'ArrowDown')]?.focus();
    };
    const gone = (e: Event) => { if (!menu.current?.contains(e.target as Node)) close(false); };
    document.addEventListener('mousedown', away, true);
    window.addEventListener('keydown', keys, true);
    window.addEventListener('resize', gone);
    document.addEventListener('scroll', gone, true);
    return () => {
      document.removeEventListener('mousedown', away, true);
      window.removeEventListener('keydown', keys, true);
      window.removeEventListener('resize', gone);
      document.removeEventListener('scroll', gone, true);
    };
  }, [open]);

  // nothing to pick any more (the feed went empty): the list goes away with the button's use
  useEffect(() => { if (disabled && open) close(false); }, [disabled, open]);

  return (
    <>
      <button ref={button} type="button" className={`tb ${open ? 'on' : ''}`} title={title} aria-label={title} aria-haspopup="menu" aria-expanded={open} disabled={disabled} data-menu-button={name}
        onClick={(e) => { byKeys.current = e.detail === 0; if (open) close(false); else setOpen(true); }}>
        {icon}
      </button>
      {open && createPortal(
        <div ref={menu} role="menu" aria-label={title} data-menu={name} className="fixed z-[60] card p-1 shadow-xl min-w-52"
          style={{ left: at?.left ?? 0, top: at?.top ?? 0, visibility: at ? 'visible' : 'hidden' }}>
          {items.map((it) => (
            <button key={it.key} type="button" role="menuitem" data-menu-item={it.key}
              onClick={(e) => { close(e.detail === 0); onPick(it.key); }}
              className="block w-full rounded-md px-3 py-2 text-left text-xs hover:bg-slate-100 focus:bg-slate-100 focus:outline-none dark:hover:bg-slate-700 dark:focus:bg-slate-700">
              <div className="font-medium text-slate-800 dark:text-slate-100">{it.label}</div>
              {it.hint && <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{it.hint}</div>}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}
