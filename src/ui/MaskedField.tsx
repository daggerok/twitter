/// <reference lib="esnext" />
import * as React from 'react';
import { useState } from 'react';
import { copyText } from '../app/browser';
import { t } from '../app/i18n';

export function MaskedField(p: { label: string; value: string; mask: (v: string) => string; placeholder: string; onChange: (v: string) => void; hint?: string }) {
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState(false);
  const copy = async () => { if (await copyText(p.value)) { setCopied(true); setTimeout(() => setCopied(false), 1200); } };
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs font-medium text-slate-600 dark:text-slate-400">{p.label}</span>
        <div className="flex items-center gap-1">
          <button type="button" className="ib" title={show ? t('Hide {label}', { label: p.label }) : t('Show {label}', { label: p.label })} onClick={() => setShow((s) => !s)}>{show ? '🙈' : '👁'}</button>
          <button type="button" className="ib" title={t('Copy {label}', { label: p.label })} onClick={() => { void copy(); }} disabled={!p.value}>{copied ? '✅' : '📋'}</button>
        </div>
      </div>
      {show
        ? <input className="inp mono text-xs" value={p.value} onChange={(e) => p.onChange(e.target.value)} placeholder={p.placeholder} autoComplete="off" spellCheck={false} />
        : <input className="inp masked text-xs" value={p.value ? p.mask(p.value) : ''} onFocus={() => setShow(true)} onChange={() => { /* editing happens in the shown state */ }} placeholder={p.placeholder} readOnly />}
      {p.hint && <div className="text-[10px] text-slate-400 mt-1">{p.hint}</div>}
    </div>
  );
}
