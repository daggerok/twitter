/// <reference lib="esnext" />
import * as React from 'react';

/** The YouTube logo (the red rounded rectangle with the white play triangle), the Media badge of a post that links a YouTube video: no word, the owner wants the logo only. */
export const YouTubeLogo = () => (
  <svg viewBox="0 0 24 24" width="1.45em" height="1.05em" role="img" aria-label="YouTube" style={{ display: 'inline-block', verticalAlign: '-0.2em' }}>
    <rect x="1" y="3.5" width="22" height="17" rx="5" fill="#ff0000" />
    <path d="M9.75 8.25v7.5l6.5-3.75z" fill="#ffffff" />
  </svg>
);

// Line icons of the buttons (owner 2026-12-04: "is this looks like upload or download? can we use some icon / emoji for that
// instead of text button? text can be tooltipped"): an 18 px drawing in the text colour, the words in title and aria-label.
// The same drawings as accounts src/viewer/ui/icons.tsx (.claude/docs/patterns/export-import-icons)
const line = (children: React.ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-[18px]" aria-hidden="true">{children}</svg>
);
/** Export, save, download: an arrow down into a tray */
export const ExportIcon = () => line(<><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M7 10l5 5 5-5" /><path d="M12 15V3" /></>);
/** Import, load, upload: the same tray, the arrow up */
export const ImportIcon = () => line(<><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M17 8l-5-5-5 5" /><path d="M12 3v12" /></>);
