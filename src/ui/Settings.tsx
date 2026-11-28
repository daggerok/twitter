/// <reference lib="esnext" />
// ---- Settings (masked values with eye and copy, like youtube) -----------------------------------------
import * as React from 'react';
import { useState } from 'react';
import { copyText } from '../app/browser';
import { USERSCRIPT_URL, type Config } from '../app/config';
import { t } from '../app/i18n';
import { maskEmail, maskId, maskSpreadsheetUrl } from '../mask';
import { spreadsheetId, spreadsheetUrl, tabOf } from '../sheets';
import { MaskedField } from './MaskedField';
import { NotifyButton } from './NotifyButton';
import { Rich } from './Rich';

export type SettingsProps = {
  cfg: Config; setCfg: (f: (c: Config) => Config) => void; notifyOn: boolean; userscript: string; connected: boolean; email: string; busy: boolean; sheetTitle: string; handle: string;
  onClose: () => void; onConnect: () => void; onDisconnect: () => void; onCreate: () => void; onList: () => void; onImport: () => void; onExport: () => void;
};

export function Settings(p: SettingsProps) {
  const id = spreadsheetId(p.cfg.spreadsheetId);
  const [showEmail, setShowEmail] = useState(false);
  const [showUrl, setShowUrl] = useState(false);
  const origin = location.origin;
  const url = id ? spreadsheetUrl(id) : '';
  return (
    <div className="card overflow-hidden text-sm shadow-lg">
      <div className="panel-head">
        <h3 className="font-bold text-emerald-500">📋 {t('Setup')}</h3>
        <button className="btn sm" onClick={p.onClose}>{t('Close')}</button>
      </div>
      <div className="p-4 space-y-4">
        <div className="space-y-1 text-xs text-slate-500 dark:text-slate-400">
          <div><strong className="text-slate-700 dark:text-slate-200">{t('What this is:')}</strong> <Rich text={t('x.com lets nobody read a timeline from outside, the posts exist only in your own logged-in browser. {tampermonkey} is a Chrome extension that runs small programs ({userscripts}, one .user.js file each) on the sites you allow it. Our file x-sync.user.js scrolls a profile on x.com and remembers the posts; the same file, running on this page, hands them to this viewer, which writes them to your Google Sheet. Tampermonkey must therefore be allowed on {both} x.com and {host}: with x.com only, the install link shows raw code instead of the install page and the posts never reach the sheet.')} nodes={{ tampermonkey: <b>Tampermonkey</b>, userscripts: <b>{t('userscripts')}</b>, both: <b>{t('both')}</b>, host: location.hostname }} /></div>
          <div><strong className="text-emerald-600 dark:text-emerald-400">{t('Auto-load + cross-device:')}</strong> {t('localStorage + your Google Sheet. Connect Google on any device and the same accounts and posts are there.')}</div>
          <div><strong className="text-blue-500">{t('Per-account tabs:')}</strong> {t('every X account gets its own tab (e.g. X-handle) inside one spreadsheet. The YT-… tabs of youtube can live in the same file.')}</div>
        </div>
        <details className="setup rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20">
          <summary className="px-4 py-3 text-sm font-semibold text-emerald-900 dark:text-emerald-200"><span className="chev">▸</span> {t('Google Sheets and Tampermonkey setup (once)')}</summary>
          <ol className="list-decimal ml-8 mr-4 mb-4 space-y-1 text-xs text-emerald-900 dark:text-emerald-200">
            <li><Rich text={t('Go to {console}, enable the {api}, OAuth consent screen (External, your email under Test users), create an OAuth 2.0 Client ID of type Web application with the authorized JavaScript origins {origin} and {local}. No secret is used')} nodes={{ console: <a className="underline text-emerald-600 dark:text-emerald-400" href="https://console.cloud.google.com/" target="_blank" rel="noreferrer">console.cloud.google.com</a>, api: <b>Google Sheets API</b>, origin: <code className="bg-emerald-100 dark:bg-emerald-800 px-1">{origin}</code>, local: <code className="bg-emerald-100 dark:bg-emerald-800 px-1">http://localhost:1234</code> }} /></li>
            <li><Rich text={t('Paste the Client ID below, press {connect}, then {create} or paste the url of an existing one')} nodes={{ connect: <b>{t('Connect Google')}</b>, create: <b>{t('Create spreadsheet')}</b> }} /></li>
            <li><Rich text={t('Install {tampermonkey}; in Chrome 138+ open its extension details, turn on {allow} and give it site access to {x} and {host}')} nodes={{ tampermonkey: <a className="underline" href="https://www.tampermonkey.net/" target="_blank" rel="noreferrer">Tampermonkey</a>, allow: <b>Allow User Scripts</b>, x: <b>x.com</b>, host: <b>{location.hostname}</b> }} /></li>
            <li><Rich text={t('Open {file}: Tampermonkey shows its install page, press Install. Reload this page: the first dot in the toolbar turns green')} nodes={{ file: <a className="underline font-medium" href={USERSCRIPT_URL}>x-sync.user.js</a> }} /></li>
            <li>{t('Type a profile link or handle in the top field, then ⬇: the profile opens on x.com (log in there first), the corner badge scrolls it; come back here and the posts are stored')}</li>
          </ol>
          <div className="px-4 pb-3 text-xs text-amber-700 dark:text-amber-300">{t('Security: only the public Client ID and the spreadsheet id are stored in this browser, the Google token lives in memory. Posts go from your browser to your Google Sheet and nowhere else.')}</div>
        </details>

        <div className={`rounded-xl border p-3 ${p.connected ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20' : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40'}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <div className="min-w-0">
              <div className="font-medium flex items-center gap-2">
                <span>{p.connected ? t('Connected as {email}', { email: showEmail ? p.email : maskEmail(p.email) }) : p.email ? t('Not connected (last {email})', { email: showEmail ? p.email : maskEmail(p.email) }) : t('Not connected to Google Sheets')}</span>
                {p.email && <button type="button" className="ib" title={showEmail ? t('Hide email') : t('Show email')} onClick={() => setShowEmail((s) => !s)}>{showEmail ? '🙈' : '👁'}</button>}
                {p.email && <button type="button" className="ib" title={t('Copy email')} onClick={() => { void copyText(p.email); }}>📋</button>}
              </div>
              {url && (
                <div className="flex items-center gap-2 mt-1">
                  <a className="text-xs underline text-emerald-700 dark:text-emerald-400 break-all" href={url} target="_blank" rel="noreferrer">{showUrl ? url : maskSpreadsheetUrl(url)}</a>
                  <button type="button" className="ib" title={showUrl ? t('Hide spreadsheet url') : t('Show spreadsheet url')} onClick={() => setShowUrl((s) => !s)}>{showUrl ? '🙈' : '👁'}</button>
                  <button type="button" className="ib" title={t('Copy spreadsheet url')} onClick={() => { void copyText(url); }}>📋</button>
                </div>
              )}
              {p.sheetTitle && <div className="text-[10px] text-slate-400 mt-1">"{p.sheetTitle}"</div>}
            </div>
            {p.connected
              ? <button className="btn sm danger" onClick={p.onDisconnect} disabled={p.busy}>{t('Disconnect')}</button>
              : <button className="btn sm primary" onClick={p.onConnect} disabled={p.busy || !p.cfg.clientId}>{t('Connect Google')}</button>}
          </div>
        </div>

        <MaskedField label="Google OAuth Client ID" value={p.cfg.clientId} mask={maskId} placeholder="1234567890-abc.apps.googleusercontent.com" onChange={(v) => p.setCfg((c) => ({ ...c, clientId: v.trim() }))} hint={t('Public, no secret. Stored in this browser only.')} />
        <MaskedField label={t('Spreadsheet ID or full URL')} value={p.cfg.spreadsheetId} mask={(v) => (v.includes('/d/') ? maskSpreadsheetUrl(v) : maskId(v))} placeholder="https://docs.google.com/spreadsheets/d/1abc…/edit" onChange={(v) => p.setCfg((c) => ({ ...c, spreadsheetId: v.trim() }))} hint={t('One spreadsheet holds the tabs of ALL your accounts.')} />

        <div className="flex flex-wrap items-center gap-2">
          <button className="btn sm primary" onClick={p.onList} disabled={p.busy || !p.connected || !id} title={t('List the X-<handle> tabs of the spreadsheet in the log')}>{t('Attach / list tabs')}</button>
          <button className="btn sm" onClick={p.onCreate} disabled={p.busy || !p.cfg.clientId} title={t('A new spreadsheet in your Google Drive')}>{t('Create new spreadsheet')}</button>
          <a className="btn sm" href={USERSCRIPT_URL}>{t('Install userscript')}</a>
          <button className="btn sm" onClick={p.onImport} title={t('A JSON file downloaded from the badge on x.com')}>{t('Import JSON')}</button>
          <label className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400 ml-auto"><input type="checkbox" checked={p.cfg.withReplies} onChange={(e) => p.setCfg((c) => ({ ...c, withReplies: e.target.checked }))} /> {t('sync replies too')}</label>
        </div>
        {/* 🔔 the same switch as the bell of the badge on x.com, kept in the script's storage (shared/notice.ts); off by default */}
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400" data-setting="notify">
          <NotifyButton on={p.notifyOn} userscript={p.userscript} />
          <span>{p.userscript ? t('Notifications of the userscript: when a run ends or a write to the sheet fails') : t('Notifications need the userscript: install it first')}</span>
        </div>
        <div className="text-[10px] text-slate-400">{t('Current account tab (auto):')} <span className="font-mono">{p.handle ? tabOf(p.handle) : '—'}</span></div>
      </div>
    </div>
  );
}
