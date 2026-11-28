/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { configFrom, EMPTY_CONFIG } from './config';

test('configFrom: the saved fields, an old config with withReplies reads without it, junk gives the empty one', () => {
  expect(configFrom({ clientId: 'c', spreadsheetId: 's', lastAccountEmail: 'e', withReplies: true })).toEqual({ clientId: 'c', spreadsheetId: 's', lastAccountEmail: 'e' });
  expect(configFrom({ clientId: 5 })).toEqual(EMPTY_CONFIG);
  expect(configFrom(null)).toEqual(EMPTY_CONFIG);
  expect(configFrom('x')).toEqual(EMPTY_CONFIG);
});
