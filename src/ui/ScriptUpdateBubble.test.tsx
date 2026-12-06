/// <reference types="bun" />
/// <reference lib="esnext" />
// The message under 👀 about a newer userscript (.claude/docs/patterns/tampermonkey-userscript "Update message under 👀")
import { afterEach, describe, expect, test } from 'bun:test';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { lang } from '../app/i18n';
import { ScriptUpdateBubble } from './ScriptUpdateBubble';

const html = (installed: string | null, served = '2.9.3') => renderToStaticMarkup(<ScriptUpdateBubble installed={installed} served={served} />);

afterEach(() => lang.set('en'));

describe('script update message', () => {
  test('an older script: the message, the install link, no close button', () => {
    const h = html('2.9.2');
    expect(h).toContain('data-script-update="2.9.3"');
    expect(h).toContain('Script 2.9.3 is out');
    expect(h).toContain('Installed: 2.9.2.');
    expect(h).toContain('href="./x-sync.user.js"');
    expect(h).toContain('Install 2.9.3');
    expect(h).not.toContain('<button');
  });
  test('the same, a newer, an unknown or a dev version: nothing', () => {
    expect(html('2.9.3')).toBe('');
    expect(html('2.10.0')).toBe('');
    expect(html(null)).toBe('');
    expect(html('dev')).toBe('');
    expect(html('2.9.2', 'dev')).toBe('');
  });
  test('Russian', () => {
    lang.set('ru');
    const h = html('2.9.2');
    expect(h).toContain('Вышел скрипт 2.9.3');
    expect(h).toContain('Установить 2.9.3');
  });
});
