/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { dropsFocus } from './focus';

test('a pointer click on a button, link, summary or role=button drops the focus', () => {
  expect(dropsFocus('BUTTON', null, 1)).toBe(true);
  expect(dropsFocus('A', null, 1)).toBe(true);
  expect(dropsFocus('SUMMARY', null, 2)).toBe(true);
  expect(dropsFocus('DIV', 'button', 1)).toBe(true);
});

test('a click made by Enter or Space (detail 0) keeps the focus for the keyboard', () => {
  expect(dropsFocus('BUTTON', null, 0)).toBe(false);
  expect(dropsFocus('A', null, 0)).toBe(false);
});

test('fields and plain blocks keep the focus', () => {
  expect(dropsFocus('INPUT', null, 1)).toBe(false);
  expect(dropsFocus('SELECT', null, 1)).toBe(false);
  expect(dropsFocus('TEXTAREA', null, 1)).toBe(false);
  expect(dropsFocus('DIV', null, 1)).toBe(false);
});
