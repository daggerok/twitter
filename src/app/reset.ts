/// <reference lib="esnext" />
// copy of fidelity-accounts src/viewer/app/reset.ts and resetView of src/viewer/app/prefs.ts, adapted: twitter's own keys,
// the Google token key of src/gis.ts, no message to the userscript (it has no "forget" yet)
// Reset (the button in the head of ⚙️ Settings): the view goes back to its defaults and the setup stays; Full also
// forgets the setup and the local copies of the posts. Nothing ever touches the Google Sheet or its tabs: the posts stay
// there, a new connect brings them back
import { TOKEN_KEY } from '../gis';
import { db } from './db';
import { FILTERS_KEY, PREFIX, SCALE_KEY, THEME_KEY } from './storage';
import { LANG_KEY } from './i18n';
import { SECTIONS_KEY } from './sections';

export const PANEL_SETUP_KEY = `${PREFIX}-panel-setup`;
export const PANEL_LOG_KEY = `${PREFIX}-panel-log`;

/** what Reset clears: the look and the remembered choices, never the setup or the posts */
export const VIEW_KEYS = [THEME_KEY, LANG_KEY, FILTERS_KEY, SCALE_KEY, PANEL_SETUP_KEY, PANEL_LOG_KEY, SECTIONS_KEY];

/** a key of this app; a neighbour app on the same origin (daggerok.github.io) keeps its own */
export const isAppKey = (k: string): boolean => k.startsWith(`${PREFIX}-`) || k === TOKEN_KEY;

/** every key of this app: the twitter-* ones (config, current account, the view) and the Google token */
export function appKeys(storage: Pick<Storage, 'length' | 'key'>): string[] {
  const out: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k && isAppKey(k)) out.push(k);
  }
  return out;
}

type Removes = Pick<Storage, 'removeItem'>;
const local = (): Storage | undefined => { try { return globalThis.localStorage; } catch { return undefined; } };
const sessionStore = (): Storage | undefined => { try { return globalThis.sessionStorage; } catch { return undefined; } };
const reloadPage = (): void => location.reload();

/** Reset: theme, language, filters, text size and open panels back to their defaults; the page reloads */
export function resetView(storage: Removes | undefined = local(), reload: () => void = reloadPage): void {
  try { VIEW_KEYS.forEach((k) => storage?.removeItem(k)); } catch { /* private window */ }
  reload();
}

/** Full reset: `disconnect` signs out of Google first (it revokes the token), then the posts kept in IndexedDB and every key of this app go */
export async function fullReset(disconnect: () => void, stores: Array<Storage | undefined> = [local(), sessionStore()], reload: () => void = reloadPage): Promise<void> {
  try { disconnect(); } catch { /* not connected */ }
  try { await db().clear(); } catch { /* no IndexedDB: no posts in it either */ }
  stores.forEach((s) => {
    try { if (s) appKeys(s).forEach((k) => s.removeItem(k)); } catch { /* blocked storage */ }
  });
  reload();
}
