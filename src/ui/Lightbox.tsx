/// <reference lib="esnext" />
import * as React from 'react';
import { useCallback, useEffect, useState } from 'react';
import { t } from '../app/i18n';
import { fullSize } from '../app/posts';
import { youtubeId } from '../filters';

export type LightboxItem = { kind: string; url: string };

/** Modal with a zoom-in animation: a photo full size, an X video with controls, a gif looping, a YouTube link as the embedded player. */
export function Lightbox({ items, index, onIndex, onClose }: { items: LightboxItem[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const [closing, setClosing] = useState(false);
  const close = useCallback(() => { setClosing(true); window.setTimeout(onClose, 180); }, [onClose]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight' && index < items.length - 1) onIndex(index + 1);
      else if (e.key === 'ArrowLeft' && index > 0) onIndex(index - 1);
    };
    document.addEventListener('keydown', key);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = prev; };
  }, [close, index, items.length, onIndex]);
  const it = items[index];
  if (!it) return null;
  const yt = it.kind === 'youtube' ? youtubeId(it.url) : null;
  const kindWord: Record<string, string> = { photo: t('photo'), video: t('video'), gif: t('gif'), youtube: 'youtube' };
  return (
    <div className={`lb ${closing ? 'out' : ''}`} onClick={close} data-lightbox={it.kind}>
      <div className="lb-box" onClick={(e) => e.stopPropagation()}>
        {it.kind === 'photo' && <img src={fullSize(it.url)} alt="" />}
        {it.kind === 'video' && <video src={it.url} controls autoPlay playsInline />}
        {it.kind === 'gif' && <video src={it.url} autoPlay loop muted playsInline />}
        {yt && <iframe src={`https://www.youtube-nocookie.com/embed/${yt}?autoplay=1`} title="YouTube" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />}
        {it.kind === 'youtube' && !yt && <a className="text-emerald-400 underline" href={it.url} target="_blank" rel="noreferrer">{it.url}</a>}
        <div className="lb-bar">
          <button type="button" className="lb-btn" onClick={() => onIndex(index - 1)} disabled={index <= 0} title={t('Previous (←)')}>‹</button>
          <span>{index + 1} / {items.length} · {kindWord[it.kind] ?? it.kind}</span>
          <button type="button" className="lb-btn" onClick={() => onIndex(index + 1)} disabled={index >= items.length - 1} title={t('Next (→)')}>›</button>
          <a className="lb-btn" href={it.url} target="_blank" rel="noreferrer" title={t('Open the file in a new tab')}>↗</a>
        </div>
        <button type="button" className="lb-btn lb-x" onClick={close} title={t('Close (Esc)')}>✕</button>
      </div>
    </div>
  );
}
