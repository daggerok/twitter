/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// copy of fidelity-accounts src/viewer/app/i18n/i18n.test.ts, adapted: the src folder of this viewer, the labels of
// src/filters.ts and src/theme.ts, the first language rule and splitNodes
import { expect, test } from 'bun:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { POST_TYPES } from '../../shared/post';
import { MEDIA_KINDS, TYPE_KINDS } from '../filters';
import { themeTitle, type ThemeMode } from '../theme';
import { firstLang, lang, LOCALES, ruPlural, splitNodes, t } from './i18n';
import { RU } from './ru';

const files = (dir: string): string[] => readdirSync(dir).sort().flatMap((f) => {
  const p = join(dir, f);
  if (p === join(__dirname, 'i18n.ts')) return []; // it explains t() in comments
  return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) ? [p] : [];
});
const SRC = join(__dirname, '..');
// t('...'), t("...") and t(`...`) with a plain literal as the first argument
const KEYS = /\bt\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g;
const unescape = (s: string) => s.replace(/\\(['"`\\])/g, '$1');

test('every t() text in src has a Russian line, and no key is built at run time', () => {
  const missing: string[] = [];
  const dynamic: string[] = [];
  let found = 0;
  files(SRC).forEach((f) => {
    const src = readFileSync(f, 'utf8');
    let m: RegExpExecArray | null;
    KEYS.lastIndex = 0;
    while ((m = KEYS.exec(src))) {
      const key = unescape(m[2]!);
      found += 1;
      if (m[1] === '`' && key.includes('${')) { dynamic.push(`${f}: ${key}`); continue; }
      if (!(key in RU)) missing.push(`${f.slice(SRC.length + 1)}: ${key}`);
    }
  });
  expect(found).toBeGreaterThan(100);
  expect(dynamic).toEqual([]);
  expect(missing).toEqual([]);
});

test('the texts drawn through t(variable) have Russian lines: dropdown labels, post types, theme titles', () => {
  const modes: ThemeMode[] = ['light', 'dark', 'system'];
  const texts = [
    ...MEDIA_KINDS.map((k) => k.label),
    ...TYPE_KINDS.map((k) => k.label),
    ...POST_TYPES,
    ...modes.flatMap((m) => [themeTitle(m, true), themeTitle(m, false)]),
  ];
  expect(texts.filter((s) => !(s in RU))).toEqual([]);
});

test('placeholders are filled in both languages; a missing Russian line falls back to English', () => {
  lang.set('en');
  expect(t('Loading @{handle}', { handle: 'FixtureAcc' })).toBe('Loading @FixtureAcc');
  expect(t('Sort by {column}', { column: 'Datetime' })).toBe('Sort by Datetime');
  lang.set('ru');
  expect(t('Loading @{handle}', { handle: 'FixtureAcc' })).toBe('Загружаю @FixtureAcc');
  expect(t('no such line')).toBe('no such line');
  // a | without an {n} is kept: the filter hints show it as the OR of the syntax
  expect(t('words in order: a*b, either: a|b')).toBe('слова по порядку: a*b, любое из: a|b');
  lang.set('en');
});

test('Russian plural forms: 1 пост, 2 поста, 5 постов', () => {
  expect([1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 101, 111, 0].map(ruPlural)).toEqual([0, 1, 1, 2, 2, 2, 2, 0, 1, 2, 0, 2, 2]);
  lang.set('ru');
  expect(t('{n} captured posts waiting', { n: 1 })).toBe('1 собранный пост ждёт');
  expect(t('{n} captured posts waiting', { n: 3 })).toBe('3 собранных поста ждут');
  expect(t('{n} captured posts waiting', { n: 11 })).toBe('11 собранных постов ждут');
  lang.set('en');
  expect(t('{n} captured posts waiting', { n: 1 })).toBe('1 captured posts waiting');
});

test('Russian lines keep the placeholders of their English text, and plural lines have three forms', () => {
  // a placeholder may repeat in the plural forms of a line, so each counts once
  const ph = (s: string) => Array.from(new Set(s.match(/\{\w+\}/g) ?? [])).sort().join(',');
  expect(Object.keys(RU).filter((k) => ph(k) !== ph(RU[k]!))).toEqual([]);
  expect(Object.keys(RU).filter((k) => k.includes('{n}') && RU[k]!.includes('|') && RU[k]!.split('|').length !== 3)).toEqual([]);
});

test('the first language: the saved choice, else English (not the browser language); dates follow it', () => {
  expect(firstLang('ru')).toBe('ru');
  expect(firstLang('en')).toBe('en');
  expect(firstLang(null)).toBe('en');
  expect(firstLang(undefined)).toBe('en');
  expect(firstLang('de')).toBe('en');
  expect(LOCALES.en).toBeUndefined(); // English keeps the browser's own date format, as before
  expect(LOCALES.ru).toBe('ru-RU');
});

test('splitNodes cuts a text only at the named placeholders', () => {
  expect(splitNodes('Open {file}: then {n} more', ['file'])).toEqual([{ text: 'Open ' }, { name: 'file' }, { text: ': then {n} more' }]);
  expect(splitNodes('{a}{b}', ['a', 'b'])).toEqual([{ name: 'a' }, { name: 'b' }]);
  expect(splitNodes('no nodes', ['x'])).toEqual([{ text: 'no nodes' }]);
});
