/// <reference lib="esnext" />
// copy of fidelity-accounts src/viewer/ui/GetStarted.tsx (setupState, setupDone, setupStarted, laterThisSession), adapted:
// pure functions over plain facts instead of reading the stores, twitter's five steps, the step order and the toolbar rule
// What a new user still has to do, decided from real facts only (no "mark as done" box): a step is done when the thing
// it asks for is there. Get started shows the open steps; once all are done it goes away and 🚀 leaves the toolbar
import { PREFIX } from './storage';

export const STEPS = ['client', 'connect', 'sheet', 'script', 'read'] as const;
export type Step = (typeof STEPS)[number];
export type SetupState = Record<Step, boolean>;

export interface SetupFacts {
  clientId: string;      // the Google OAuth Client ID typed in
  connected: boolean;    // a Google token is in hand
  spreadsheetId: string; // the id parsed out of the spreadsheet field ('' for nothing usable)
  script: string;        // the userscript version: its hello or the data-xsync stamp it leaves on <html> ('' when not seen)
  handle: string;        // the profile shown (the field after Enter)
  posts: number;         // posts of that profile on screen (its tab, or the local copy of it)
}

export function setupState(f: SetupFacts): SetupState {
  return {
    client: !!f.clientId.trim(),
    connect: f.connected,
    sheet: !!f.spreadsheetId,
    script: !!f.script,
    read: !!f.handle && f.posts > 0,
  };
}

/** every step done: Get started and 🚀 go away */
export const setupDone = (s: SetupState): boolean => STEPS.every((k) => s[k]);
/**
 * Something is set up here already (fidelity-accounts, owner 2026-11-27: "we should not do expand if we have some settings
 * at all"): only a browser with nothing set gets the settings sliding down by themselves
 */
export const setupStarted = (s: SetupState): boolean => s.client || s.sheet || s.read;
/** the steps still to do, in their order */
export const openSteps = (s: SetupState): Step[] => STEPS.filter((k) => !s[k]);
/** the number a step keeps in the list (1 to 5), so "3, 4, 5" says the first two are done */
export const stepNumber = (k: Step): number => STEPS.indexOf(k) + 1;
/** a field (Client ID, spreadsheet) shows in its section of ⚙️ Settings unless its step is in sight in Get started: one place at a time */
export const settingsField = (k: Step, shownSteps: readonly Step[]): boolean => shownSteps.indexOf(k) < 0;
/** 🚀 in the toolbar: only once the page has settled (the script's mark comes a moment after load) and while a step is open */
export const showRocket = (settled: boolean, s: SetupState): boolean => settled && !setupDone(s);

// ✕ on settings that opened by themselves holds for this browser session: the next visit opens them again while nothing is set
export const LATER_KEY = `${PREFIX}-setup-later`;
type Session = Pick<Storage, 'getItem' | 'setItem'>;
const session = (): Session | undefined => { try { return globalThis.sessionStorage; } catch { return undefined; } };
export const laterThisSession = (s: Session | undefined = session()): void => { try { s?.setItem(LATER_KEY, '1'); } catch { /* blocked storage */ } };
export const saidLater = (s: Session | undefined = session()): boolean => { try { return s?.getItem(LATER_KEY) === '1'; } catch { return false; } };
/** the settings slide down by themselves after the page settled: nothing set up here and no ✕ in this session */
export const autoOpen = (s: SetupState, later: boolean): boolean => !setupStarted(s) && !later;
