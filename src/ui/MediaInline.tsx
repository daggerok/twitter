/// <reference lib="esnext" />
import * as React from 'react';
import type { Media } from '../../shared/post';

/** Inline photos, videos and gifs of a post (the media column when 🖼 media is on, and the hover preview). */
export function MediaInline({ media, scale, className }: { media: Media[]; scale: number; className: string }) {
  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {media.map((m, i) => (m.type === 'photo'
        ? <a key={i} href={m.url} target="_blank" rel="noreferrer"><img src={m.url} alt="" loading="lazy" className="rounded-lg border border-slate-200 dark:border-slate-700 object-cover" style={{ maxHeight: `${Math.round(220 * scale)}px` }} /></a>
        : <video key={i} src={m.url} controls={m.type === 'video'} autoPlay={m.type === 'gif'} loop={m.type === 'gif'} muted={m.type === 'gif'} playsInline preload={m.type === 'gif' ? 'auto' : 'metadata'} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-black" style={{ maxHeight: `${Math.round(260 * scale)}px`, maxWidth: '100%' }} />))}
    </div>
  );
}
