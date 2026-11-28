/// <reference lib="esnext" />
// The Parcel entry of the viewer (src/index.html): mounts the App (src/ui/App.tsx); state and rules live in src/app/.
import * as React from 'react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';

const rootEl = document.getElementById('root');
if (rootEl) createRoot(rootEl).render(<StrictMode><App /></StrictMode>);
