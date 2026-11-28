/// <reference lib="esnext" />
// The toolbar row: the handle field, ⚙️, the status dots (they open the log), ⬇ and 🔄 sync, ☁️ and 🔌 Google, ↻ reload, the exports, the theme.
import * as React from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { Post } from '../../shared/post';
import type { Config } from '../app/config';
import { maskEmail } from '../mask';
import { nextMode, themeIcon, themeTitle, type ThemeMode } from '../theme';
import type { LogLine } from './LogConsole';

export function Toolbar({ current, setCurrent, load, showSettings, setShowSettings, showLog, setShowLog, log, scriptVersion, connected, email, sid, openSync, cfg, isBusy, connect, disconnect, exportCsv, exportJson, feed, dark, themeMode, night, setThemeMode }: {
  current: string; setCurrent: (v: string) => void; load: () => Promise<void>;
  showSettings: boolean; setShowSettings: Dispatch<SetStateAction<boolean>>; showLog: boolean; setShowLog: Dispatch<SetStateAction<boolean>>; log: LogLine[];
  scriptVersion: string; connected: boolean; email: string; sid: string; openSync: (mode: 'incremental' | 'full') => void; cfg: Config; isBusy: boolean;
  connect: (interactive: boolean) => Promise<boolean>; disconnect: () => void; exportCsv: () => void; exportJson: () => void; feed: Post[];
  dark: boolean; themeMode: ThemeMode; night: boolean; setThemeMode: Dispatch<SetStateAction<ThemeMode>>;
}) {
  return (
    <div className="flex flex-col md:flex-row md:items-center gap-2 py-4">
      <div className="flex items-center gap-2 w-full md:flex-1 min-w-0">
        <form className="flex-1 min-w-0" onSubmit={(e) => { e.preventDefault(); void load(); }}>
          <input className="inp mono" title="X profile link or @handle, Enter loads its stored posts" placeholder="X profile link or @handle (https://x.com/elonmusk)…" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </form>
      </div>
      <div className="grid grid-flow-col auto-cols-fr justify-items-center gap-1.5 w-full md:flex md:w-auto">
        <button className={`tb ${showSettings ? 'on' : ''}`} title="Settings" onClick={() => setShowSettings((s) => !s)}>⚙️</button>
        <button className={`tb ${showLog ? 'on' : ''}`} title={`Log (${log.length}). Dots: userscript ${scriptVersion ? `v${scriptVersion} installed` : 'not installed in this browser'}, Google Sheets ${connected ? `connected${email ? ` as ${maskEmail(email)}` : ''}` : 'not connected'}`} onClick={() => setShowLog((s) => !s)}>
          <span className="flex items-center gap-1">
            <span className={`dot ${scriptVersion ? 'bg-emerald-500' : 'bg-red-500'}`} data-script={scriptVersion || 'none'} />
            <span className={`dot ${connected && sid ? 'bg-blue-500' : 'bg-slate-400'}`} data-google={connected ? 'on' : 'off'} />
          </span>
        </button>
        <button className="tb blue font-bold" title="Update: sync the new posts of this profile (opens x.com)" onClick={() => openSync('incremental')} disabled={!current.trim()}>⬇</button>
        <button className="tb" title="Full refresh: sync the whole visible timeline again (opens x.com)" onClick={() => openSync('full')} disabled={!current.trim()}>🔄</button>
        {/* every button is always there (no toolbar jumps): disabled when it makes no sense right now */}
        <button className="tb blue" title={cfg.clientId ? (connected ? 'Google Sheets connected' : 'Connect Google Sheets') : 'Connect Google Sheets (paste the Client ID in Settings first)'} onClick={() => { void connect(true); }} disabled={isBusy || connected || !cfg.clientId}>☁️</button>
        <button className="tb rose" title={connected ? 'Disconnect Google' : 'Disconnect Google (not connected)'} onClick={disconnect} disabled={isBusy || !connected}>🔌</button>
        <button className="tb green" title={connected && sid ? 'Ensure the tab and reload the posts from Google Sheets' : 'Ensure the tab and reload the posts from Google Sheets (connect Google and set the spreadsheet first)'} onClick={() => { void load(); }} disabled={isBusy || !connected || !sid || !current.trim()}>↻</button>
        <button className="tb green flex-col leading-none" title="Export CSV of the filtered feed" onClick={exportCsv} disabled={!feed.length}>📥<span className="text-[8px] font-bold tracking-wide">CSV</span></button>
        <button className="tb green flex-col leading-none" title="Export JSON of the filtered feed" onClick={exportJson} disabled={!feed.length}>📥<span className="text-[8px] font-bold tracking-wide">JSON</span></button>
        <button className={`tb theme ${dark ? 'sun' : ''}`} title={themeTitle(themeMode, night)} onClick={() => setThemeMode((m) => nextMode(m))} data-theme-mode={themeMode}>
          <span className="relative inline-flex">{themeIcon(themeMode, night).icon}{themeIcon(themeMode, night).auto && <span className="absolute -top-1.5 -right-2 text-[8px] font-bold leading-none" data-auto>A</span>}</span>
        </button>
      </div>
    </div>
  );
}
