/// <reference lib="esnext" />
// copy of fidelity-accounts src/viewer/ui/SettingsPanel.tsx, adapted: twitter's sections (Google Sheets, the script and
// the posts files, User preferences), Get started only while a step is open, the fields of an open step shown in it and
// nowhere else; SettingsResets with twitter's words and reset (src/app/reset.ts); no Export and Import of the settings
// ⚙️ Settings (slides down under the toolbar): 🚀 Get started on top while something needs setup, then one section per
// topic, one setting per row; each header folds its section and the choice is kept in this browser (src/app/sections.ts)
import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { USERSCRIPT_URL, type Config } from '../app/config';
import { t } from '../app/i18n';
import { fullReset, resetView } from '../app/reset';
import { readSections, saveSection, sectionOpen } from '../app/sections';
import { openSteps, setupDone, setupStarted, settingsField, type SetupState } from '../app/setup';
import { maskEmail, maskId, maskSheetField, maskSpreadsheetUrl } from '../mask';
import { spreadsheetId, spreadsheetUrl, tabOf } from '../sheets';
import { GetStarted, Needs } from './GetStarted';
import { MaskedField, RevealCopy } from './MaskedField';
import { NotifySetting } from './NotifySetting';
import { RepliesSetting, ThemeLanguageSetting } from './LookSettings';
import { Section } from './Section';
import { SettingRow } from './SettingRow';
import type { Theme } from './ThemeButton';

const storage = (): Storage | undefined => { try { return globalThis.localStorage; } catch { return undefined; } };

export type SettingsPanelProps = {
  state: SetupState; expand: number; theme: Theme;
  cfg: Config; setCfg: (f: (c: Config) => Config) => void;
  connected: boolean; email: string; busy: boolean; sheetTitle: string; handle: string; fieldHandle: string;
  script: string; notifyOn: boolean; canExport: boolean;
  onConnect: () => void; onDisconnect: () => void; onCreate: () => void; onList: () => void; onRead: () => void;
  onImport: () => void; onExportCsv: () => void; onExportJson: () => void;
};

export function SettingsPanel(p: SettingsPanelProps) {
  const done = setupDone(p.state);
  const [choices, setChoices] = useState(() => readSections(storage()));
  const fold = (id: string, open: boolean, set: (v: boolean) => void) => { set(open); setChoices(saveSection(storage(), id, open)); };
  // Get started: open untouched only in a browser with nothing set up yet; 🚀 opens it for this visit
  const [setupOpen, setSetupOpen] = useState(() => sectionOpen(choices, 'get-started', !setupStarted(p.state)));
  useEffect(() => { if (p.expand) setSetupOpen(true); }, [p.expand]);
  const [googleOpen, setGoogleOpen] = useState(() => sectionOpen(choices, 'google', true));
  const [filesOpen, setFilesOpen] = useState(() => sectionOpen(choices, 'files', true));
  const [prefsOpen, setPrefsOpen] = useState(() => sectionOpen(choices, 'preferences', true));

  // which steps show is a snapshot, taken again when something happens (connect, the script, a read) and when a field
  // of Get started is left or confirmed: a step must not vanish under the cursor at the first typed character
  const [snap, setSnap] = useState(p.state);
  const box = useRef<HTMLDivElement>(null);
  const typing = () => { const a = document.activeElement; return !!a && a.tagName === 'INPUT' && !!box.current?.contains(a); };
  const settle = () => setSnap(p.state);
  useEffect(() => { if (!typing()) settle(); }, [p.state.client, p.state.connect, p.state.sheet, p.state.script, p.state.read]);
  // the steps in sight; their fields live there and leave the sections below until the step is done
  const steps = !done && setupOpen ? openSteps(snap) : [];

  const change = (c: Partial<Config>) => p.setCfg((x) => ({ ...x, ...c }));
  const [showEmail, setShowEmail] = useState(false);
  const [showUrl, setShowUrl] = useState(false);
  const sid = spreadsheetId(p.cfg.spreadsheetId);
  const url = sid ? spreadsheetUrl(sid) : '';

  return (
    <div className="flex flex-col gap-4 text-sm">
      {!done && (
        <Section id="get-started" title={`🚀 ${t('Get started')}`} note={t('needs setup')} open={setupOpen} onToggle={() => fold('get-started', !setupOpen, setSetupOpen)}>
          <div ref={box} onBlur={settle} onKeyDown={(e) => { if (e.key === 'Enter') settle(); }}>
            <GetStarted steps={steps} state={p.state} cfg={p.cfg} change={change} busy={p.busy} script={p.script} fieldHandle={p.fieldHandle} onConnect={p.onConnect} onCreate={p.onCreate} onRead={p.onRead} />
          </div>
        </Section>
      )}

      <Section id="google" title={`☁️ ${t('Google Sheets')}`} note={p.connected ? t('connected') : t('not connected')} open={googleOpen} onToggle={() => fold('google', !googleOpen, setGoogleOpen)}>
        <div className="flex flex-col gap-4">
          {/* the Google account and the spreadsheet, the fidelity-accounts box: lit while connected */}
          <div className={`rounded-xl border p-3 ${p.connected ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-900/20' : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/40'}`} data-sheets-box>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex min-w-0 flex-col gap-1">
                <div className="flex min-w-0 flex-wrap items-center gap-2 font-medium" data-account>
                  <span className="min-w-0 break-all">{p.connected ? t('Connected as {email}', { email: showEmail ? p.email : maskEmail(p.email) }) : p.email ? t('Not connected (last {email})', { email: showEmail ? p.email : maskEmail(p.email) }) : t('Not connected to Google Sheets')}</span>
                  {p.email && <RevealCopy label={t('email')} value={p.email} shown={showEmail} onToggle={() => setShowEmail((s) => !s)} />}
                </div>
                {url && (
                  <div className="flex min-w-0 items-center gap-2" data-sheet-link>
                    <a className="masked min-w-0 break-all text-xs underline" href={url} target="_blank" rel="noreferrer" title={t('Open the spreadsheet')}>{showUrl ? url : maskSpreadsheetUrl(url)}</a>
                    <RevealCopy label={t('spreadsheet link')} value={url} shown={showUrl} onToggle={() => setShowUrl((s) => !s)} />
                  </div>
                )}
                {p.sheetTitle && <div className="text-xs text-slate-600 dark:text-slate-300">"{p.sheetTitle}"</div>}
                <div className="text-xs text-slate-600 dark:text-slate-300">{t('Current account tab (auto):')} <span className="font-mono">{p.handle ? tabOf(p.handle) : '—'}</span></div>
              </div>
              {p.connected
                ? <button type="button" className="btn sm danger" onClick={p.onDisconnect} disabled={p.busy}>{t('Disconnect')}</button>
                : <button type="button" className="btn sm primary" onClick={p.onConnect} disabled={p.busy || !p.cfg.clientId}>{t('Connect Google')}</button>}
            </div>
          </div>
          {settingsField('client', steps) && (
            <MaskedField label="Google OAuth Client ID" value={p.cfg.clientId} mask={maskId} placeholder="1234567890-abc.apps.googleusercontent.com" onChange={(v) => change({ clientId: v.trim() })} hint={t('Public, no secret. Stored in this browser only.')} />
          )}
          {settingsField('sheet', steps) && (
            <MaskedField label={t('Spreadsheet link or ID')} value={p.cfg.spreadsheetId} mask={maskSheetField} placeholder="https://docs.google.com/spreadsheets/d/1abc…/edit" onChange={(v) => change({ spreadsheetId: v.trim() })} hint={t('One spreadsheet holds the tabs of ALL your accounts.')} />
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn sm" onClick={p.onList} disabled={p.busy || !p.connected || !sid} title={t('List the X-<handle> tabs of the spreadsheet in the log')}>{t('Attach / list tabs')}</button>
            <button type="button" className="btn sm" onClick={p.onCreate} disabled={p.busy || !p.cfg.clientId} title={t('A new spreadsheet in your Google Drive')}>{t('Create new spreadsheet')}</button>
            <Needs when={!p.cfg.clientId} text={t('needs the Client ID first')} />
          </div>
          <p className="text-xs text-amber-800 dark:text-amber-300">{t('Kept in this browser only: the public Client ID, the spreadsheet id and the Google sign-in until it expires (about an hour; Disconnect forgets it at once). Posts go from your browser to your Google Sheet and nowhere else.')}</p>
        </div>
      </Section>

      <Section id="files" title={`🧩 ${t('Script and posts files')}`} open={filesOpen} onToggle={() => fold('files', !filesOpen, setFilesOpen)}>
        <div className="setting-rows">
          <SettingRow name="script" control={<a className="btn sm" href={USERSCRIPT_URL}>{p.script ? t('Reinstall') : t('Install the script')}</a>}>
            {t('Script')}: {p.script ? <b>v{p.script}</b> : t('not seen on this page')}. {t('Tampermonkey runs it on x.com and on this page.')}
          </SettingRow>
          <SettingRow name="import" control={<button type="button" className="btn sm" onClick={p.onImport}>{t('Import JSON')}</button>}>
            {t('A JSON file downloaded from the badge on x.com: its posts go into the tab of their account')}
          </SettingRow>
          <SettingRow name="export" control={<>
            <button type="button" className="btn sm" onClick={p.onExportCsv} disabled={!p.canExport}>📥 CSV</button>
            <button type="button" className="btn sm" onClick={p.onExportJson} disabled={!p.canExport}>📥 JSON</button>
          </>}>
            {t('The posts of the filtered feed as a file')}
          </SettingRow>
        </div>
      </Section>

      <Section id="preferences" title={`🎛️ ${t('User preferences')}`} open={prefsOpen} onToggle={() => fold('preferences', !prefsOpen, setPrefsOpen)}>
        <div className="setting-rows">
          <ThemeLanguageSetting theme={p.theme} />
          <NotifySetting on={p.notifyOn} userscript={p.script} />
          <RepliesSetting on={p.cfg.withReplies} onChange={(on) => change({ withReplies: on })} />
        </div>
      </Section>
    </div>
  );
}

// One reset button in the panel's header (fidelity-accounts SettingsResets): the word Reset does the reset and the box
// with the word Full says how far it goes. Not ticked: the view only, the setup stays (resetView). Ticked: everything
// this app keeps in this browser (fullReset), so the full one still takes two clicks. The Google Sheet is never touched
export function SettingsResets({ onDisconnect }: { onDisconnect: () => void }) {
  const [full, setFull] = useState(false);
  return (
    <div role="group" aria-label={t('Reset')} data-resets data-reset-kind={full ? 'full' : 'view'}
      className={`flex min-h-[1.875rem] items-stretch overflow-hidden rounded-lg border text-xs font-medium transition-colors ${full ? 'border-rose-400 dark:border-rose-500/70' : 'border-amber-400 dark:border-amber-500/70'}`}>
      <button type="button" data-reset={full ? 'full' : 'view'} onClick={() => (full ? fullReset(onDisconnect) : resetView())}
        className={`pl-2.5 pr-1.5 transition-colors ${full ? 'text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-400/10' : 'text-amber-800 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-400/10'}`}
        title={full
          ? t('Everything this app keeps in this browser: the Google setup and sign-in, the local copies of the posts and the view. Your Google Sheet keeps every post')
          : t('Theme, language, filters, text size and open panels back to their defaults; the setup stays')}>{t('Reset')}</button>
      <label className="flex cursor-pointer items-center gap-1.5 pl-1.5 pr-2.5 text-rose-700 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-400/10"
        title={t('Ticked: Reset also forgets the Google setup and the local copies of the posts')}>
        <input type="checkbox" className="peer sr-only" checked={full} onChange={(e) => setFull(e.target.checked)} data-full-reset-switch />
        <span aria-hidden="true" className="grid h-3.5 w-3.5 place-items-center rounded-[3px] border border-rose-500 text-[10px] leading-none text-transparent peer-checked:bg-rose-600 peer-checked:text-white peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-rose-400 dark:border-rose-400 dark:peer-checked:bg-rose-500">✓</span>
        {t('Full')}
      </label>
    </div>
  );
}
