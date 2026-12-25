/// <reference types="bun" />
/// <reference lib="esnext" />
import { afterEach, beforeEach, expect, test } from 'bun:test';
import { FakeSheet } from '../../shared/fake-sheet';
import { fromRow } from '../../shared/post';
import { samplePost } from '../../shared/post.test';
import { DirectWriter } from './sheets-gm';

const TAB = 'X-demo';
const globals = globalThis as unknown as Record<string, unknown>;
const demo = (id: string, over = {}) => samplePost({ id, handle: 'demo', ...over });
let sheet: FakeSheet;

beforeEach(() => {
  sheet = new FakeSheet();
  globals.GM_xmlhttpRequest = (o: { method: string; url: string; data?: string; onload: (r: { status: number; responseText: string }) => void }) =>
    o.onload({ status: 200, responseText: JSON.stringify(sheet.request(o.method, o.url, o.data)) });
});
afterEach(() => { delete globals.GM_xmlhttpRequest; });

const reading = async () => {
  const w = new DirectWriter({ token: 'fake', expiresAt: Date.now() + 3_600_000, spreadsheetId: 'fake', email: '' }, 'demo');
  await w.prepare();
  return w;
};

[true, false].forEach((hidden) => test(`a post ${hidden ? 'hidden' : 'shown again'} in the viewer during a read stays so, its other cells are updated`, async () => {
  sheet.fill(TAB, [demo('1002'), demo('1001', { hidden: !hidden, likes: 10, in_reply_to_text: 'old words' })]);
  const w = await reading();
  (sheet.row(TAB, '1001') as string[])[25] = hidden ? 'TRUE' : 'FALSE'; // the owner's click, after the tab was read
  const r = await w.write([demo('1001', { likes: 50, last_seen_at: '2026-12-01T00:00:00.000Z', in_reply_to_text: 'new words', source: 'graphql', type: 'reply' })]);
  expect(r).toEqual({ inserted: 0, updated: 1 });
  expect(w.updated).toBe(1);
  expect(fromRow(sheet.row(TAB, '1001') as string[])).toMatchObject({ hidden, likes: 50, last_seen_at: '2026-12-01T00:00:00.000Z', in_reply_to_text: 'new words' });
  expect(sheet.written.slice(-2)).toEqual([`${TAB}!A3:Y3`, `${TAB}!AA3:AA3`]);
}));

test('another pinned post read from x.com unpins the old row, writing only that cell; a plain record unpins nothing', async () => {
  sheet.fill(TAB, [demo('1002'), demo('1001', { is_pinned: true })]);
  const w = await reading();
  await w.write([demo('1001', { source: 'graphql' }), demo('1002', { source: 'graphql' })]);
  expect(sheet.row(TAB, '1001')?.[22]).toBe('TRUE');
  await w.write([demo('1003', { is_pinned: true, source: 'graphql' })]);
  expect(sheet.row(TAB, '1001')?.[22]).toBe('FALSE');
  expect(sheet.row(TAB, '1003')?.[22]).toBe('TRUE');
  expect(sheet.written).toContain(`${TAB}!W3`);
});

test('a new post gets its whole row, hidden included', async () => {
  sheet.fill(TAB, [demo('1001')]);
  const w = await reading();
  expect(await w.write([demo('1003'), demo('1001')])).toEqual({ inserted: 1, updated: 1 });
  expect(sheet.row(TAB, '1003')).toHaveLength(27);
  expect(sheet.row(TAB, '1003')?.[25]).toBe('FALSE');
});
