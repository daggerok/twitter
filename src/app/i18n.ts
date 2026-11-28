/// <reference lib="esnext" />
// copy of fidelity-accounts src/viewer/app/i18n.ts, adapted: one file instead of a folder (ru.ts next to it), its own tiny store (no shared/store here), the key twitter-lang, LOCALES keeps English on the browser's locale, plus splitNodes for texts with links and bold words
// English and Russian (the mykplan-adp way, pattern i18n-en-ru): the key IS the English text, so English needs no
// dictionary and a missing Russian line falls back to English. A flag button switches, the choice is remembered.
// Placeholders: t('{n} posts', { n }). Keys must be plain literals: i18n.test.ts checks every t('...') in src
import { PREFIX } from './storage';
import { RU } from './ru';

export type Lang = 'en' | 'ru';
export const LANG_FLAGS: Record<Lang, string> = { en: '🇺🇸', ru: '🇷🇺' };
export const LANG_KEY = `${PREFIX}-lang`;
/** dates and times: English stays on the browser's own locale (as before the language switch), Russian is ru-RU */
export const LOCALES: Record<Lang, string | undefined> = { en: undefined, ru: 'ru-RU' };

export interface Store<T> {
  get(): T;
  set(next: T): void;
  subscribe(fn: () => void): () => void;
}

function createStore<T>(initial: T): Store<T> {
  let value = initial;
  const subs = new Set<() => void>();
  return {
    get: () => value,
    set(next) {
      if (Object.is(next, value)) return;
      value = next;
      subs.forEach((fn) => fn());
    },
    subscribe(fn) {
      subs.add(fn);
      return () => { subs.delete(fn); };
    },
  };
}

/** the first language: the saved choice, else English (never the browser's language) */
export const firstLang = (saved: string | null | undefined): Lang => (saved === 'ru' ? 'ru' : 'en');

const read = (): Lang => {
  try { return firstLang(globalThis.localStorage?.getItem(LANG_KEY)); } catch { return 'en'; }
};

export const lang = createStore<Lang>(read());

export function setLang(next: Lang): void {
  try { globalThis.localStorage?.setItem(LANG_KEY, next); } catch { /* private window: this session only */ }
  try { document.documentElement.lang = next; } catch { /* tests */ }
  lang.set(next);
}

/** the locale of dates and times in the language in use */
export const locale = (): string | undefined => LOCALES[lang.get()];

/** the Russian plural form of a count: 0 for 1, 21, 101 (пост), 1 for 2-4, 22-24 (поста), 2 for the rest (5, 11-14: постов) */
export function ruPlural(n: number): 0 | 1 | 2 {
  const a = Math.abs(Math.trunc(n));
  const ten = a % 10;
  const hundred = a % 100;
  if (ten === 1 && hundred !== 11) return 0;
  if (ten >= 2 && ten <= 4 && (hundred < 12 || hundred > 14)) return 1;
  return 2;
}

// A Russian line may hold its three plural forms split by | ('{n} пост|{n} поста|{n} постов'): the count in {n}
// picks one. English keys never hold a | that comes with an {n}
export function t(text: string, params?: Record<string, string | number>): string {
  let out = lang.get() === 'ru' ? RU[text] ?? text : text;
  if (out.includes('|') && typeof params?.n === 'number') out = out.split('|')[ruPlural(params.n)] ?? out;
  if (params) Object.keys(params).forEach((k) => { out = out.split(`{${k}}`).join(String(params[k])); });
  return out;
}

/**
 * A translated text cut at the placeholders that stand for elements (a link, a bold word, code): `names` are the
 * placeholders to cut at, the rest stays text. ui/Rich.tsx puts the elements in: t() leaves {name} as is without params
 */
export function splitNodes(text: string, names: readonly string[]): Array<{ text: string } | { name: string }> {
  const out: Array<{ text: string } | { name: string }> = [];
  const re = /\{(\w+)\}/g;
  let at = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (names.indexOf(m[1]!) < 0) continue;
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    out.push({ name: m[1]! });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}
