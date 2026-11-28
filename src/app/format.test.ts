/// <reference types="bun" />
/// <reference types="node" />
import { describe, expect, test } from 'bun:test';
import { errorText, fmtDate } from './format';

describe('texts', () => {
  test('errorText: the message of an Error, anything else as a string', () => {
    expect(errorText(new Error('boom'))).toBe('boom');
    expect(errorText('plain')).toBe('plain');
    expect(errorText(404)).toBe('404');
  });
  test('fmtDate: a date that does not parse stays as is, an empty one is a dash', () => {
    expect(fmtDate('not a date')).toBe('not a date');
    expect(fmtDate('')).toBe('—');
    expect(fmtDate('2026-11-28T12:00:00Z')).toContain('2026');
  });
});
