/// <reference lib="esnext" />
// copy of fidelity-accounts src/viewer/ui/GetStarted.tsx, adapted: twitter's five steps; the state comes in as props
// (src/app/setup.ts decides it), the snapshot of which steps show lives in SettingsPanel; a step keeps its number
// 1 to 5; no `all` mode: once every step is done Get started goes away and the same controls live in the sections below
// Get started, the first section of ⚙️ Settings: only the steps still open, each with what to do, its own action and
// a done mark that lights up from real facts (the step then leaves the list when the field is left)
import * as React from 'react';
import { USERSCRIPT_URL, type Config } from '../app/config';
import { t } from '../app/i18n';
import { stepNumber, type SetupState, type Step } from '../app/setup';
import { maskId, maskSheetField } from '../mask';
import { MaskedField } from './MaskedField';
import { Rich } from './Rich';

// a disabled button says which step it waits for (fidelity-accounts: pale buttons with no reason looked broken)
export const Needs = ({ when, text }: { when: boolean; text: string }) => (when ? <span className="text-xs text-amber-700 dark:text-amber-400" data-needs>{text}</span> : null);

const Code = ({ children }: { children: React.ReactNode }) => <code className="rounded bg-slate-100 px-1 text-[0.8em] dark:bg-slate-700">{children}</code>;
const LINK = 'underline text-emerald-700 dark:text-emerald-400';
const HINT = 'text-xs text-slate-500 dark:text-slate-400';

function StepItem({ n, title, done, children, id }: { n: number; title: string; done: boolean; children: React.ReactNode; id: Step }) {
  return (
    <li className="flex gap-3" data-step={id} data-done={done ? 'yes' : 'no'}>
      <span aria-hidden="true" className={`flex size-7 flex-none items-center justify-center rounded-full text-sm font-semibold ${done ? 'bg-emerald-700 text-white' : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'}`}>{done ? '✓' : n}</span>
      <div className="min-w-0 flex-1">
        <div className="font-semibold">{title}{done && <span className="sr-only"> ({t('done')})</span>}</div>
        <div className="mt-1 flex flex-col gap-2 text-sm text-slate-600 dark:text-slate-300">{children}</div>
      </div>
    </li>
  );
}

export type GetStartedProps = {
  steps: Step[];          // which steps show (a snapshot: a step must not vanish under the cursor)
  state: SetupState;      // the live state: the done marks
  cfg: Config; change: (p: Partial<Config>) => void;
  busy: boolean; script: string; fieldHandle: string;
  onConnect: () => void; onCreate: () => void; onWatch: () => void;
};

export function GetStarted(p: GetStartedProps) {
  const origin = location.origin;
  const body: Record<Step, { title: string; content: React.ReactNode }> = {
    client: { title: t('Google OAuth Client ID'), content: <>
      <span><Rich text={t('In {console}: enable the Google Sheets API, set the OAuth consent screen to External with your email under Test users, then create an OAuth client ID of type Web application with this authorized JavaScript origin:')} nodes={{ console: <a className={LINK} href="https://console.cloud.google.com/" target="_blank" rel="noreferrer">console.cloud.google.com</a> }} /> <Code>{origin}</Code></span>
      <span className={HINT}>{t('Already have an OAuth client of type Web application for another app of yours? The same client works: add this origin to it if it is not there.')}</span>
      <MaskedField label="Google OAuth Client ID" value={p.cfg.clientId} mask={maskId} placeholder="1234567890-abc.apps.googleusercontent.com" onChange={(v) => p.change({ clientId: v.trim() })} hint={t('Public, no secret. Stored in this browser only.')} />
    </> },
    connect: { title: t('Connect Google'), content: <>
      <span>{t('Google asks you to pick your account once; later the page connects by itself.')}</span>
      <span className={HINT}>{t('Your own client in Testing mode makes Google show "Google hasn\'t verified this app": press Advanced, then Go to (the name of your app), and allow the Sheets access.')}</span>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn sm primary" disabled={!p.cfg.clientId || p.state.connect || p.busy} onClick={p.onConnect}>{t('Connect Google')}</button>
        <Needs when={!p.cfg.clientId} text={t('needs the Client ID first')} />
      </div>
    </> },
    sheet: { title: t('Google Sheet for your posts'), content: <>
      <span>{t('Create a new spreadsheet in your Google Drive, or paste the link of one you made. Each X account gets its own tab X-<handle> in it; a sheet other apps use is fine.')}</span>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn sm primary" disabled={!p.state.connect || p.busy} onClick={p.onCreate}>{t('Create a spreadsheet')}</button>
        <Needs when={!p.state.connect} text={t('needs Connect Google first, or paste a link below')} />
      </div>
      <MaskedField label={t('Spreadsheet link or ID')} value={p.cfg.spreadsheetId} mask={maskSheetField} placeholder="https://docs.google.com/spreadsheets/d/1abc…/edit" onChange={(v) => p.change({ spreadsheetId: v.trim() })} />
    </> },
    script: { title: t('Tampermonkey and the sync script'), content: <>
      <span><Rich text={t('Install Tampermonkey. In Chrome 138+ open its extension details: turn on {allow} and give it site access to {x} and {host}. Then open the script and press Install, and reload this page.')} nodes={{ allow: <b>Allow User Scripts</b>, x: <b>x.com</b>, host: <b>{location.hostname}</b> }} /></span>
      <span className={HINT}>{t('Both sites are needed: the script reads the profiles on x.com and hands the posts to this page. With x.com only, the install link shows raw code and the posts never reach the sheet.')}</span>
      <div className="flex flex-wrap items-center gap-2">
        <a className="btn sm" href="https://www.tampermonkey.net/" target="_blank" rel="noreferrer">Tampermonkey</a>
        <a className={`btn sm ${p.state.script ? '' : 'primary'}`} href={USERSCRIPT_URL} data-install-script>{p.state.script ? t('Reinstall') : t('Install the script')}</a>
        <span className="text-xs">{t('Script')}: {p.script ? <b>v{p.script}</b> : t('not seen on this page')}</span>
      </div>
    </> },
    read: { title: t('First profile read'), content: <>
      <span>{t('Type a profile link or @handle in the top field and press Enter, then 👀: the profile opens on x.com in one tab (log in there first), the badge in its corner reads it and watches it, and the posts come into your sheet and here. Later ↻ here asks that tab for the new posts.')}</span>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn sm primary" disabled={!p.state.script || !p.fieldHandle} onClick={p.onWatch}>👀 {p.fieldHandle ? t('Open @{handle} on x.com', { handle: p.fieldHandle }) : t('Open on x.com')}</button>
        <Needs when={!p.state.script} text={t('needs the script installed first')} />
        <Needs when={!!p.state.script && !p.fieldHandle} text={t('type a profile in the top field first')} />
      </div>
    </> },
  };

  return (
    <div className="flex flex-col gap-4" data-get-started>
      <p className="text-sm text-slate-600 dark:text-slate-300">{t('Your posts stay yours: x.com lets nobody read a timeline from outside, so a Tampermonkey script reads the profiles in your own logged-in browser and this page puts the posts into your own Google Sheet. Nothing goes anywhere else. What still needs setup:')}</p>
      <ol className="grid gap-5 lg:grid-cols-2">
        {p.steps.map((k) => <StepItem key={k} id={k} n={stepNumber(k)} title={body[k].title} done={p.state[k]}>{body[k].content}</StepItem>)}
      </ol>
    </div>
  );
}
