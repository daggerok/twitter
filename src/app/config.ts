/// <reference lib="esnext" />
// The settings kept in this browser (Client ID, spreadsheet, last Google account) and the fixed links.
import { CONFIG_KEY, lsJson, lsSet } from './storage';

export const USERSCRIPT_URL = './x-sync.user.js';
export const REPO_URL = 'https://github.com/daggerok/twitter';

export type Config = { clientId: string; spreadsheetId: string; lastAccountEmail: string };
export const EMPTY_CONFIG: Config = { clientId: '', spreadsheetId: '', lastAccountEmail: '' };

const text = (v: unknown): string => (typeof v === 'string' ? v : '');

/** The saved config, only the fields there are now: an older one (with `withReplies`, gone in 2.9.0) reads without errors. */
export const configFrom = (raw: unknown): Config => {
  const c = raw && typeof raw === 'object' ? (raw as Partial<Record<keyof Config, unknown>>) : {};
  return { clientId: text(c.clientId), spreadsheetId: text(c.spreadsheetId), lastAccountEmail: text(c.lastAccountEmail) };
};

export const loadConfig = (): Config => configFrom(lsJson<unknown>(CONFIG_KEY, {}));
export const saveConfig = (cfg: Config): void => { lsSet(CONFIG_KEY, JSON.stringify(cfg)); };
