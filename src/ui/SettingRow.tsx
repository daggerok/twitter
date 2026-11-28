/// <reference lib="esnext" />
// copy of fidelity-accounts src/viewer/ui/SettingRow.tsx, adapted: the React namespace import of this repo, an optional data-setting name
// One line of ⚙️ Settings: its control (a switch, a button) and a short text beside it that says what it does.
// One component for every such line (rules/reusable-components.md): theme and language, notifications, replies, files.
// Inside `.setting-rows` (src/index.css) the controls of a section share one column from sm up, so the texts start on one
// line; on a phone the text goes under its control when it has less than 12rem beside it
import * as React from 'react';

export function SettingRow({ control, children, name }: { control: React.ReactNode; children: React.ReactNode; name?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1" data-setting-row data-setting={name}>
      <div className="flex flex-none items-center gap-1">{control}</div>
      <span className="min-w-[12rem] flex-1 text-xs text-slate-600 dark:text-slate-300">{children}</span>
    </div>
  );
}
