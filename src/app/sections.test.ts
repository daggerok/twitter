/// <reference types="bun" />
/// <reference lib="esnext" />
// copy of fidelity-accounts src/viewer/app/sections.test.ts, adapted: twitter's section ids
import { expect, test } from 'bun:test';
import { SECTIONS_KEY, readSections, saveSection, sectionOpen } from './sections';

const store = (seed: Record<string, string> = {}) => {
  const m = new Map(Object.entries(seed));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } };
};

test('a section the owner folded stays folded, an untouched one follows its default', () => {
  const s = store();
  expect(sectionOpen(readSections(s), 'google', true)).toBe(true);
  expect(sectionOpen(readSections(s), 'google', false)).toBe(false);
  saveSection(s, 'google', false);
  expect(sectionOpen(readSections(s), 'google', true)).toBe(false);
  // another section keeps its own choice
  expect(sectionOpen(readSections(s), 'preferences', true)).toBe(true);
  saveSection(s, 'preferences', false);
  expect(readSections(s)).toEqual({ google: false, preferences: false });
  expect(SECTIONS_KEY).toBe('twitter-settings-sections');
});

test('a broken or foreign saved value reads as no choice', () => {
  expect(readSections(store({ [SECTIONS_KEY]: 'not json' }))).toEqual({});
  expect(readSections(store({ [SECTIONS_KEY]: '{"a":"yes","b":true}' }))).toEqual({ b: true });
  expect(readSections(undefined)).toEqual({});
});
