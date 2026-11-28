/// <reference lib="esnext" />
import * as React from 'react';

/** The YouTube logo (the red rounded rectangle with the white play triangle), the Media badge of a post that links a YouTube video: no word, the owner wants the logo only. */
export const YouTubeLogo = () => (
  <svg viewBox="0 0 24 24" width="1.45em" height="1.05em" role="img" aria-label="YouTube" style={{ display: 'inline-block', verticalAlign: '-0.2em' }}>
    <rect x="1" y="3.5" width="22" height="17" rx="5" fill="#ff0000" />
    <path d="M9.75 8.25v7.5l6.5-3.75z" fill="#ffffff" />
  </svg>
);
