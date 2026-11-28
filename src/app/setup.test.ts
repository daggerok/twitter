/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { LATER_KEY, autoOpen, laterThisSession, openSteps, saidLater, settingsField, setupDone, setupStarted, setupState, showRocket, stepNumber, type SetupFacts } from './setup';

const NONE: SetupFacts = { clientId: '', connected: false, spreadsheetId: '', script: '', handle: '', posts: 0 };
const ALL: SetupFacts = { clientId: '123-abc.apps.googleusercontent.com', connected: true, spreadsheetId: '1AbcDef', script: '2.8.0', handle: 'FixtureAcc', posts: 12 };

test('a fresh browser: every step open, nothing started, the settings may open by themselves', () => {
  const s = setupState(NONE);
  expect(openSteps(s)).toEqual(['client', 'connect', 'sheet', 'script', 'read']);
  expect(setupDone(s)).toBe(false);
  expect(setupStarted(s)).toBe(false);
  expect(autoOpen(s, false)).toBe(true);
  expect(autoOpen(s, true)).toBe(false); // ✕ earlier in this session
});

test('each step is done by its own fact only', () => {
  expect(openSteps(setupState({ ...NONE, clientId: '  ' }))).toContain('client'); // spaces are no Client ID
  expect(openSteps(setupState({ ...NONE, clientId: 'x' }))).not.toContain('client');
  expect(openSteps(setupState({ ...NONE, connected: true }))).toEqual(['client', 'sheet', 'script', 'read']);
  expect(openSteps(setupState({ ...NONE, spreadsheetId: '1Abc' }))).toEqual(['client', 'connect', 'script', 'read']);
  expect(openSteps(setupState({ ...NONE, script: 'dev' }))).toEqual(['client', 'connect', 'sheet', 'read']);
  // a first read needs a profile in the field and posts of it on screen
  expect(openSteps(setupState({ ...NONE, handle: 'FixtureAcc' }))).toContain('read');
  expect(openSteps(setupState({ ...NONE, posts: 3 }))).toContain('read');
  expect(openSteps(setupState({ ...NONE, handle: 'FixtureAcc', posts: 3 }))).toEqual(['client', 'connect', 'sheet', 'script']);
});

test('some done: only the open ones stay, numbers keep their place; all done: no steps, no 🚀', () => {
  const some = setupState({ ...ALL, connected: false, script: '' });
  expect(openSteps(some)).toEqual(['connect', 'script']);
  expect(openSteps(some).map(stepNumber)).toEqual([2, 4]);
  expect(setupStarted(some)).toBe(true);
  expect(autoOpen(some, false)).toBe(false); // something is set up: no sliding down by itself
  const all = setupState(ALL);
  expect(openSteps(all)).toEqual([]);
  expect(setupDone(all)).toBe(true);
  expect(showRocket(true, all)).toBe(false);
  expect(showRocket(true, some)).toBe(true);
  expect(showRocket(false, some)).toBe(false); // before the page settled 🚀 would flash and go
});

test('a phone that only reads the sheet (no script) has started: it never slides the settings down by itself', () => {
  const phone = setupState({ ...ALL, script: '' });
  expect(setupDone(phone)).toBe(false);
  expect(setupStarted(phone)).toBe(true);
});

test('"later this session" lives in sessionStorage and survives a blocked storage', () => {
  const m = new Map<string, string>();
  const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } };
  expect(saidLater(s)).toBe(false);
  laterThisSession(s);
  expect(m.get(LATER_KEY)).toBe('1');
  expect(saidLater(s)).toBe(true);
  const blocked = { getItem: (): string | null => { throw new Error('blocked'); }, setItem: (): void => { throw new Error('blocked'); } };
  expect(saidLater(blocked)).toBe(false);
  expect(() => laterThisSession(blocked)).not.toThrow();
  expect(saidLater(undefined)).toBe(false);
});

test('a field shows in one place: in its step while the step is in sight, else in its section', () => {
  expect(settingsField('client', ['client', 'connect'])).toBe(false);
  expect(settingsField('sheet', ['client', 'connect'])).toBe(true);
  expect(settingsField('client', [])).toBe(true); // Get started folded or all done
});
