/// <reference lib="esnext" />
// copy of fidelity-accounts src/viewer/ui/MaskedField.tsx, adapted: copyText from src/app/browser.ts, aria-labels on the
// buttons and the field (pattern masked-settings), the React namespace import of this repo
// Settings values hidden behind dots, 👁 shows and hides, 📋 copies without showing (✅ for a moment after copying).
// Only 👁 shows the value: clicking or focusing the dots does not; editing happens in the shown state. An empty field
// has nothing to hide: it takes typing at once and stays editable until it is left
import * as React from 'react';
import { useState } from 'react';
import { copyText } from '../app/browser';
import { t } from '../app/i18n';

export const iconButton = 'ib disabled:opacity-40';
const input = 'inp text-xs'; // .mono while shown, .masked while hidden

/** the 👁 and 📋 pair, also used next to the email and the spreadsheet link */
export function RevealCopy({ label, value, shown, onToggle }: { label: string; value: string; shown: boolean; onToggle: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => { if (await copyText(value)) { setCopied(true); setTimeout(() => setCopied(false), 1200); } };
  const toggle = shown ? t('Hide {label}', { label }) : t('Show {label}', { label });
  const copyTitle = t('Copy {label}', { label });
  return (
    <span className="flex flex-none items-center gap-1">
      <button type="button" className={iconButton} title={toggle} aria-label={toggle} onClick={onToggle}>{shown ? '🙈' : '👁'}</button>
      <button type="button" className={iconButton} title={copyTitle} aria-label={copyTitle} disabled={!value} onClick={() => { void copy(); }}>{copied ? '✅' : '📋'}</button>
    </span>
  );
}

export function MaskedField(p: { label: string; value: string; mask: (v: string) => string; placeholder: string; onChange: (v: string) => void; hint?: string }) {
  const [show, setShow] = useState(false);
  const [editing, setEditing] = useState(false);
  const editable = show || editing || !p.value;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{p.label}</span>
        <RevealCopy label={p.label} value={p.value} shown={show} onToggle={() => setShow((s) => !s)} />
      </div>
      {editable
        ? <input className={`${input} mono`} aria-label={p.label} value={p.value} onChange={(e) => p.onChange(e.target.value)} onFocus={() => setEditing(true)} onBlur={() => setEditing(false)} placeholder={p.placeholder} autoComplete="off" spellCheck={false} />
        : <input className={`${input} masked cursor-default`} aria-label={p.label} value={p.mask(p.value)} title={t('Press 👁 to show and edit')} placeholder={p.placeholder} readOnly data-masked />}
      {p.hint && <div className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">{p.hint}</div>}
    </div>
  );
}
