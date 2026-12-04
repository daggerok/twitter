/// <reference lib="esnext" />
// The posts files as icons (owner 2026-12-04: "is this looks like upload or download? can we use some icon / emoji for that
// instead of text button? text can be tooltipped", .claude/docs/patterns/export-import-icons): Export is the tray with the
// arrow down and opens CSV or JSON, Import the tray with the arrow up; the words are the tooltip and the aria-label.
// One component each for the toolbar and the files section of ⚙️ Settings (rules/reusable-components.md)
import * as React from 'react';
import { t } from '../app/i18n';
import { ExportIcon, ImportIcon } from './icons';
import { MenuButton } from './MenuButton';

/** Export of the filtered feed: one icon, a menu with CSV and JSON; disabled (never hidden) while the feed is empty */
export function FeedExport({ disabled, onCsv, onJson }: { disabled: boolean; onCsv: () => void; onJson: () => void }) {
  return (
    <MenuButton name="export" icon={<ExportIcon />} title={t('Export: the filtered feed as a CSV or JSON file')} disabled={disabled}
      onPick={(k) => (k === 'csv' ? onCsv() : onJson())}
      items={[
        { key: 'csv', label: 'CSV', hint: t('A table, one post a line') },
        { key: 'json', label: 'JSON', hint: t('The posts as they are, Import reads them back') },
      ]} />
  );
}

/** Import of a JSON file: the badge's file on x.com or one saved by Export */
export function FeedImport({ onImport }: { onImport: () => void }) {
  const text = t('Import: a JSON file of posts, from the badge on x.com or saved by Export');
  return (
    <button type="button" className="tb" title={text} aria-label={text} data-import-button onClick={onImport}>
      <ImportIcon />
    </button>
  );
}
