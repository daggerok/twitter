/// <reference lib="esnext" />
// The settings kept in this browser (Client ID, spreadsheet, last Google account, replies) and the fixed links.
import { CONFIG_KEY, lsJson, lsSet } from './storage';

export const USERSCRIPT_URL = './x-sync.user.js';
export const REPO_URL = 'https://github.com/daggerok/twitter';

export type Config = { clientId: string; spreadsheetId: string; lastAccountEmail: string; withReplies: boolean };
export const EMPTY_CONFIG: Config = { clientId: '', spreadsheetId: '', lastAccountEmail: '', withReplies: false };

export const loadConfig = (): Config => ({ ...EMPTY_CONFIG, ...lsJson<Partial<Config>>(CONFIG_KEY, {}) });
export const saveConfig = (cfg: Config): void => lsSet(CONFIG_KEY, JSON.stringify(cfg));
