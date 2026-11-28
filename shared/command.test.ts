/// <reference types="bun" />
/// <reference lib="esnext" />
import { describe, expect, test } from 'bun:test';
import { COMMAND_MAX_AGE_MS, freshCommand, isCommandHandle, READ_GAP_MS, readAllowed, readAtKey, readWaitMs, refusedMinutes } from './command';

const now = 1_800_000_000_000;

describe('↻ in the viewer asks the x.com tab to read', () => {
  test('freshCommand: a read of a real handle, at most 2 minutes old', () => {
    expect(freshCommand({ at: now - 1_000, handle: 'FixtureAcc', kind: 'read' }, now)).toEqual({ at: now - 1_000, handle: 'FixtureAcc', kind: 'read' });
    expect(freshCommand({ at: now - COMMAND_MAX_AGE_MS, handle: 'a', kind: 'read' }, now)).toBeNull();
    expect(freshCommand({ at: now + 5_000, handle: 'a', kind: 'read' }, now)).toBeNull();
    expect(freshCommand({ at: now, handle: 'a', kind: 'full' }, now)).toBeNull();
    expect(freshCommand({ at: now, handle: 'not a handle', kind: 'read' }, now)).toBeNull();
    expect(freshCommand({ at: String(now), handle: 'a', kind: 'read' }, now)).toBeNull();
    expect(freshCommand('{"at":1}', now)).toBeNull();
    expect(freshCommand(null, now)).toBeNull();
  });

  test('readAllowed and readWaitMs: 10 minutes after the last read taken, per profile', () => {
    expect(readAllowed(undefined, now)).toBe(true); // never asked
    expect(readAllowed(null, now)).toBe(true);
    expect(readAllowed(now - 30_000, now)).toBe(false); // ↻ twice within a minute
    expect(readWaitMs(now - 30_000, now)).toBe(READ_GAP_MS - 30_000);
    expect(readAllowed(now - READ_GAP_MS + 1, now)).toBe(false);
    expect(readAllowed(now - READ_GAP_MS, now)).toBe(true);
    expect(readWaitMs(now - 11 * 60_000, now)).toBe(0);
    expect(readAllowed(now + 60_000, now)).toBe(true); // the clock was set back: not stuck
    // the time is kept per profile, whatever the case of the handle
    expect(readAtKey('FixtureAcc')).toBe(readAtKey('fixtureacc'));
    expect(readAtKey('a')).not.toBe(readAtKey('b'));
  });

  test('refusedMinutes: read N minutes ago, the next in M, at least 1', () => {
    expect(refusedMinutes(READ_GAP_MS - 30_000)).toEqual({ ago: 0, left: 10 });
    expect(refusedMinutes(4 * 60_000 + 1)).toEqual({ ago: 5, left: 5 });
    expect(refusedMinutes(1)).toEqual({ ago: 9, left: 1 });
    expect(refusedMinutes(-5)).toEqual({ ago: 10, left: 1 });
    expect(refusedMinutes(READ_GAP_MS * 3)).toEqual({ ago: 0, left: 10 });
  });

  test('isCommandHandle: 1 to 15 letters, digits or _', () => {
    expect(['a', 'Fixture_Acc1', 'x'.repeat(15)].every(isCommandHandle)).toBe(true);
    expect(['', 'x'.repeat(16), 'a b', '../a', 5, null].some(isCommandHandle)).toBe(false);
  });
});
