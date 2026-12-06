/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { APP_VERSION, isOlder } from './version';

test('isOlder compares numbers, not text', () => {
  expect(isOlder('2.9.2', '2.9.3')).toBe(true);
  expect(isOlder('2.9.3', '2.10.0')).toBe(true);
  expect(isOlder('2.9.3', '2.9.3')).toBe(false);
  expect(isOlder('2.10.0', '2.9.3')).toBe(false);
});

test('anything unparsable is never called outdated', () => {
  expect(isOlder(null, '2.9.3')).toBe(false);
  expect(isOlder('', '2.9.3')).toBe(false);
  expect(isOlder('dev', '2.9.3')).toBe(false);
  expect(isOlder('2.9.2', 'dev')).toBe(false);
});

test('APP_VERSION is the build value or dev', () => {
  expect(APP_VERSION).toBe(process.env.APP_VERSION || 'dev');
});
