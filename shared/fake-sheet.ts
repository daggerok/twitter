/// <reference lib="esnext" />
// Tests only: one spreadsheet in memory that answers the Sheets API calls of the viewer and of the userscript.
import { toRow, type Post } from './post';

const letters = (s: string): number => s.split('').reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

/** `'X-demo'!A1` -> `X-demo!A1` */
const unquoted = (range: string): string => range.replace(/^'(.+)'!/, '$1!');

export class FakeSheet {
  readonly tabs = new Map<string, string[][]>();
  /** Every range written, as the API got it. */
  readonly written: string[] = [];

  fill(tab: string, posts: Post[]): void { this.tabs.set(tab, [[], ...posts.map(toRow)]); }
  row(tab: string, id: string): string[] | undefined { return (this.tabs.get(tab) || []).find((r) => r[0] === id); }
  ids(tab: string): string[] { return (this.tabs.get(tab) || []).slice(1).map((r) => r[0] || '').filter(Boolean); }

  private put(quoted: string, values: string[][]): void {
    const range = unquoted(quoted);
    this.written.push(range);
    const m = /^(.+)!([A-Z]+)(\d+)/.exec(range);
    if (!m) throw new Error(`bad range ${range}`);
    const rows = this.tabs.get(m[1]) || [];
    values.forEach((cells, i) => {
      const at = Number(m[3]) - 1 + i;
      while (rows.length <= at) rows.push([]);
      cells.forEach((v, c) => { rows[at][letters(m[2]) + c] = v; });
    });
    this.tabs.set(m[1], rows);
  }

  request(method: string, url: string, body?: string): unknown {
    const path = decodeURIComponent(url.replace(/^.*\/spreadsheets\/[^/:?]+/, ''));
    const json = body ? JSON.parse(body) : {};
    if (path.startsWith('?')) return { sheets: Array.from(this.tabs.entries()).map(([title, rows], i) => ({ properties: { title, sheetId: i, gridProperties: { rowCount: rows.length } } })) };
    if (path === ':batchUpdate') {
      json.requests.forEach((r: { addSheet?: { properties: { title: string } } }) => { if (r.addSheet) this.tabs.set(r.addSheet.properties.title, []); });
      return {};
    }
    if (path === '/values:batchUpdate') { json.data.forEach((d: { range: string; values: string[][] }) => this.put(d.range, d.values)); return {}; }
    if (path.includes(':append')) {
      const tab = unquoted(json.range).split('!')[0];
      const first = (this.tabs.get(tab) || []).length + 1;
      this.put(`${tab}!A${first}`, json.values);
      return { updates: { updatedRange: `${tab}!A${first}:AA${first + json.values.length - 1}` } };
    }
    if (method === 'PUT') { this.put(json.range, json.values); return {}; }
    const read = /^\/values\/(.+)!A2:([A-Z]+)$/.exec(path);
    if (method === 'GET' && read) return { values: (this.tabs.get(read[1].replace(/^'(.+)'$/, '$1')) || []).slice(1).map((r) => r.slice(0, letters(read[2]) + 1)) };
    throw new Error(`not faked: ${method} ${path}`);
  }
}
