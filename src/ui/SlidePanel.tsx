/// <reference lib="esnext" />
// copy of fidelity-accounts src/viewer/ui/SlidePanel.tsx, adapted: the gap is padding below the card (the panel opens at
// the top of the scrolling area, under the toolbar's own bottom padding), twitter's .card look, the React namespace import
// A panel that slides down under the toolbar and back up; `tools` sit right after the title (Reset in ⚙️ Settings)
import * as React from 'react';
import { t } from '../app/i18n';

export function SlidePanel({ open, title, onClose, id, children, tools }: { open: boolean; title: string; onClose: () => void; id: string; children: React.ReactNode; tools?: React.ReactNode }) {
  return (
    // the gap is padding inside the sliding part, so it opens and closes with the panel in one motion; closed it is
    // inert: its fields leave the Tab order and the screen reader
    <div id={id} className={`slide-wrap shrink-0 ${open ? 'open' : ''}`} inert={!open}>
      <div className="slide-inner">
        <div className="pb-4">
          <section className="card overflow-hidden" aria-label={title}>
            <div className="panel-head">
              <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
                <h2 className="text-sm font-semibold">{title}</h2>
                {tools}
              </div>
              <button type="button" className="tb self-start" title={t('Close')} aria-label={t('Close')} onClick={onClose}>✕</button>
            </div>
            <div className="p-4 sm:px-6">{children}</div>
          </section>
        </div>
      </div>
    </div>
  );
}
