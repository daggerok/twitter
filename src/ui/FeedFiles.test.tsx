/// <reference types="bun" />
/// <reference lib="esnext" />
// The Export and Import icons (.claude/docs/patterns/export-import-icons): no text in the button, an svg drawing, the
// tooltip and the screen reader name are the same words, starting with the verb, in English and in Russian
import { afterEach, describe, expect, test } from 'bun:test';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { lang } from '../app/i18n';
import { FeedExport, FeedImport } from './FeedFiles';

const noop = () => {};
/** the button of the markup: its attributes and its text without the tags */
const read = (html: string) => {
  const button = /<button([^>]*)>([\s\S]*)<\/button>/.exec(html);
  if (!button) throw new Error(`no button in ${html}`);
  const attr = (name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(button[1]!)?.[1];
  return { title: attr('title'), label: attr('aria-label'), disabled: /\sdisabled=""/.test(button[1]!), popup: attr('aria-haspopup'), svg: button[2]!.includes('<svg'), text: button[2]!.replace(/<[^>]*>/g, '').trim() };
};

afterEach(() => lang.set('en'));

describe('Export icon', () => {
  test('no text, an svg, title = aria-label = "Export: ...", it opens a menu', () => {
    const b = read(renderToStaticMarkup(<FeedExport disabled={false} onCsv={noop} onJson={noop} />));
    expect(b.text).toBe('');
    expect(b.svg).toBe(true);
    expect(b.title).toBe('Export: the filtered feed as a CSV or JSON file');
    expect(b.label).toBe(b.title);
    expect(b.popup).toBe('menu');
    expect(b.disabled).toBe(false);
  });
  test('an empty feed: disabled, still there', () => {
    const b = read(renderToStaticMarkup(<FeedExport disabled onCsv={noop} onJson={noop} />));
    expect(b.disabled).toBe(true);
    expect(b.svg).toBe(true);
  });
  test('in Russian the tooltip starts with Экспорт', () => {
    lang.set('ru');
    const b = read(renderToStaticMarkup(<FeedExport disabled={false} onCsv={noop} onJson={noop} />));
    expect(b.title?.startsWith('Экспорт: ')).toBe(true);
    expect(b.label).toBe(b.title);
  });
});

describe('Import icon', () => {
  test('no text, an svg, title = aria-label = "Import: ..."', () => {
    const b = read(renderToStaticMarkup(<FeedImport onImport={noop} />));
    expect(b.text).toBe('');
    expect(b.svg).toBe(true);
    expect(b.title?.startsWith('Import: ')).toBe(true);
    expect(b.label).toBe(b.title);
  });
  test('in Russian the tooltip starts with Импорт', () => {
    lang.set('ru');
    const b = read(renderToStaticMarkup(<FeedImport onImport={noop} />));
    expect(b.title?.startsWith('Импорт: ')).toBe(true);
    expect(b.label).toBe(b.title);
  });
});

test('Export and Import draw different arrows into the same tray', () => {
  const ex = renderToStaticMarkup(<FeedExport disabled={false} onCsv={noop} onJson={noop} />);
  const im = renderToStaticMarkup(<FeedImport onImport={noop} />);
  const tray = 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4';
  expect(ex.includes(tray) && im.includes(tray)).toBe(true);
  expect(ex.includes('M7 10l5 5 5-5')).toBe(true);
  expect(im.includes('M17 8l-5-5-5 5')).toBe(true);
});
