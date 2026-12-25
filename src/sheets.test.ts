/// <reference types="bun" />
/// <reference lib="esnext" />
import { afterEach, beforeEach, expect, test } from 'bun:test';
import { FakeSheet } from '../shared/fake-sheet';
import { fromRow } from '../shared/post';
import { samplePost } from '../shared/post.test';
import { writeHidden, writePostHidden } from './sheets';

const TAB = 'X-demo';
const demo = (id: string, over = {}) => samplePost({ id, handle: 'demo', ...over });
const realFetch = globalThis.fetch;
let sheet: FakeSheet;

beforeEach(() => {
  sheet = new FakeSheet();
  globalThis.fetch = (async (url: string, init?: RequestInit) => Response.json(sheet.request(init?.method || 'GET', String(url), init?.body as string | undefined))) as unknown as typeof fetch;
});
afterEach(() => { globalThis.fetch = realFetch; });

test('hiding a post writes its hidden cell only: 50 likes in the sheet stay 50 when the viewer still has 10', async () => {
  sheet.fill(TAB, [demo('1002'), demo('1001', { likes: 50 })]);
  await writePostHidden('fake', 'fake', TAB, demo('1001', { likes: 10, hidden: true }));
  expect(fromRow(sheet.row(TAB, '1001') as string[])).toMatchObject({ likes: 50, hidden: true });
  expect(sheet.written).toEqual([`${TAB}!Z3`]);
  await writePostHidden('fake', 'fake', TAB, demo('1001', { likes: 10, hidden: false }));
  expect(fromRow(sheet.row(TAB, '1001') as string[])).toMatchObject({ likes: 50, hidden: false });
});

test('a post the tab has no row for is appended with its mark', async () => {
  sheet.fill(TAB, [demo('1002')]);
  await writePostHidden('fake', 'fake', TAB, demo('1001', { hidden: true }));
  expect(sheet.ids(TAB)).toEqual(['1002', '1001']);
  expect(sheet.row(TAB, '1001')?.[25]).toBe('TRUE');
});

test('several marks go in one write, ids without a row come back and add nothing', async () => {
  sheet.fill(TAB, [demo('1003', { hidden: true }), demo('1002'), demo('1001')]);
  expect(await writeHidden('fake', 'fake', TAB, { 1001: true, 1003: false, 999: true })).toEqual(['999']);
  expect(sheet.ids(TAB)).toEqual(['1003', '1002', '1001']);
  expect(['1003', '1002', '1001'].map((id) => sheet.row(TAB, id)?.[25])).toEqual(['FALSE', 'FALSE', 'TRUE']);
});
