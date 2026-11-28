/// <reference lib="esnext" />
// The toolbar row: the handle field, 🚀 (only while a setup step is open), ⚙️, the status dots (they open the log), ⬇ and 🔄 sync,
// ☁️ and 🔌 Google, ↻ reload, the exports, the language, the theme.
import * as React from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { Post } from '../../shared/post';
import type { Config } from '../app/config';
import { t } from '../app/i18n';
import { maskEmail } from '../mask';
import { LangButton } from './LangButton';
import type { LogLine } from './LogConsole';
import { ThemeButton, type Theme } from './ThemeButton';

export function Toolbar({ current, setCurrent, load, rocket, onRocket, showSettings, onSettings, showLog, setShowLog, log, scriptVersion, connected, email, sid, openSync, cfg, isBusy, connect, disconnect, exportCsv, exportJson, feed, theme }: {
  current: string; setCurrent: (v: string) => void; load: () => Promise<void>;
  rocket: boolean; onRocket: () => void; showSettings: boolean; onSettings: () => void; showLog: boolean; setShowLog: Dispatch<SetStateAction<boolean>>; log: LogLine[];
  scriptVersion: string; connected: boolean; email: string; sid: string; openSync: (mode: 'incremental' | 'full') => void; cfg: Config; isBusy: boolean;
  connect: (interactive: boolean) => Promise<boolean>; disconnect: () => void; exportCsv: () => void; exportJson: () => void; feed: Post[];
  theme: Theme;
}) {
  return (
    <div className="flex flex-col md:flex-row md:items-center gap-2 py-4">
      <div className="flex items-center gap-2 w-full md:flex-1 min-w-0">
        <form className="flex-1 min-w-0" onSubmit={(e) => { e.preventDefault(); void load(); }}>
          <input className="inp mono" title={t('X profile link or @handle, Enter loads its stored posts')} placeholder={t('X profile link or @handle (https://x.com/elonmusk)…')} value={current} onChange={(e) => setCurrent(e.target.value)} />
        </form>
      </div>
      <div className="tbar grid grid-flow-col auto-cols-fr justify-items-center gap-0 sm:gap-1.5 w-full md:flex md:w-auto">
        {/* 🚀 only while something needs setup, right before ⚙️ (the fidelity-accounts navbar): it opens ⚙️ with Get started unfolded */}
        {rocket && <button type="button" className="tb" title={t('Get started: the setup steps')} aria-label={t('Get started: the setup steps')} onClick={onRocket} data-get-started-button>🚀</button>}
        <button type="button" className={`tb ${showSettings ? 'on' : ''}`} title={t('Settings')} aria-label={t('Settings')} aria-expanded={showSettings} aria-controls="settings-wrap" data-panel-button="settings" onClick={onSettings}>⚙️</button>
        <button className={`tb ${showLog ? 'on' : ''}`} title={t('Log ({count}). Dots: userscript {script}, Google Sheets {google}', { count: log.length, script: scriptVersion ? t('v{version} installed', { version: scriptVersion }) : t('not installed in this browser'), google: connected ? (email ? t('connected as {email}', { email: maskEmail(email) }) : t('connected')) : t('not connected') })} onClick={() => setShowLog((s) => !s)}>
          <span className="flex items-center gap-1">
            <span className={`dot ${scriptVersion ? 'bg-emerald-500' : 'bg-red-500'}`} data-script={scriptVersion || 'none'} />
            <span className={`dot ${connected && sid ? 'bg-blue-500' : 'bg-slate-400'}`} data-google={connected ? 'on' : 'off'} />
          </span>
        </button>
        <button className="tb blue font-bold" title={t('Update: sync the new posts of this profile (opens x.com)')} onClick={() => openSync('incremental')} disabled={!current.trim()}>⬇</button>
        <button className="tb" title={t('Full refresh: sync the whole visible timeline again (opens x.com)')} onClick={() => openSync('full')} disabled={!current.trim()}>🔄</button>
        {/* every button is always there (no toolbar jumps): disabled when it makes no sense right now */}
        <button className="tb blue" title={cfg.clientId ? (connected ? t('Google Sheets connected') : t('Connect Google Sheets')) : t('Connect Google Sheets (paste the Client ID in Settings first)')} onClick={() => { void connect(true); }} disabled={isBusy || connected || !cfg.clientId}>☁️</button>
        <button className="tb rose" title={connected ? t('Disconnect Google') : t('Disconnect Google (not connected)')} onClick={disconnect} disabled={isBusy || !connected}>🔌</button>
        <button className="tb green" title={connected && sid ? t('Ensure the tab and reload the posts from Google Sheets') : t('Ensure the tab and reload the posts from Google Sheets (connect Google and set the spreadsheet first)')} onClick={() => { void load(); }} disabled={isBusy || !connected || !sid || !current.trim()}>↻</button>
        <button className="tb green flex-col leading-none" title={t('Export CSV of the filtered feed')} onClick={exportCsv} disabled={!feed.length}>📥<span className="text-[8px] font-bold tracking-wide">CSV</span></button>
        <button className="tb green flex-col leading-none" title={t('Export JSON of the filtered feed')} onClick={exportJson} disabled={!feed.length}>📥<span className="text-[8px] font-bold tracking-wide">JSON</span></button>
        {/* the language right before the theme, the theme stays last (the fidelity-accounts order) */}
        <LangButton />
        <ThemeButton theme={theme} />
      </div>
    </div>
  );
}
