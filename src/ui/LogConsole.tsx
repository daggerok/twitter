/// <reference lib="esnext" />
// The debug console under the toolbar: the sync status, the waiting captures, where the posts on screen come from, the log lines.
import * as React from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { Post } from '../../shared/post';
import { fmtDate } from '../app/format';
import type { Run, Status } from '../bridge';
import { tabOf } from '../sheets';

export type LogLine = { ts: string; msg: string };

export function LogConsole({ showLog, log, setLog, runStatus, outboxCount, canStore, handle, fromSheet, posts, lastRun }: {
  showLog: boolean; log: LogLine[]; setLog: Dispatch<SetStateAction<LogLine[]>>; runStatus: Status; outboxCount: number; canStore: boolean;
  handle: string; fromSheet: boolean; posts: Post[]; lastRun: Run | undefined;
}) {
  return (
    <div id="log-wrap" className={`slide-wrap ${showLog ? 'open' : ''}`}>
      <div className="slide-inner">
        <div className="pb-4">
          <div className="card overflow-hidden text-xs">
            <div className="panel-head text-[11px]">
              <div className="font-semibold text-emerald-500 min-w-0 flex flex-wrap items-center gap-x-3">
                <span>🐛 Debug Console <span className="font-normal text-slate-400">({log.length})</span></span>
                {runStatus?.state === 'running' && <span className="font-normal text-slate-600 dark:text-slate-300" data-sync-status>⏳ Syncing @{runStatus.handle} ({runStatus.mode}): {runStatus.seen} posts so far{runStatus.message ? ` · ${runStatus.message}` : ''}</span>}
                {outboxCount > 0 && <span className="font-normal text-slate-600 dark:text-slate-300">📥 {outboxCount} captured posts waiting{canStore ? ', storing…' : ''}</span>}
                {handle && (
                  <span className="font-normal text-emerald-600 dark:text-emerald-400" data-synced-line>
            {fromSheet ? <>☁️ Synced to Google Sheets • tab: <span className="font-mono">{tabOf(handle)}</span></> : posts.length ? '💾 local copy' : '—'}{lastRun ? ` • last sync ${fmtDate(lastRun.finished_at)}: ${lastRun.mode}, ${lastRun.posts_seen} seen, ${lastRun.stop_reason.replace(/_/g, ' ')} (${lastRun.source || '?'}${lastRun.source === 'dom' ? ': fallback, press 🔄 with the current script' : ''})` : ''}
                  </span>
                )}
              </div>
              <button className="btn sm" onClick={() => setLog([])}>Clear</button>
            </div>
            {log.length ? (
              <div className="max-h-44 overflow-auto themed-scroll p-1">
                <table className="w-full font-mono text-[11px]">
                  <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/40">
                    {log.map((l, i) => (
                      <tr key={i}>
                        <td className="px-2 py-1 text-slate-400 tabular-nums w-8">{log.length - i}</td>
                        <td className={`px-2 py-1 ${l.msg.startsWith('❌') ? 'text-rose-500' : l.msg.startsWith('✅') || l.msg.startsWith('☁️') ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>{l.msg}</td>
                        <td className="px-2 py-1 text-right text-[10px] text-slate-400 tabular-nums w-24">{l.ts}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <div className="px-3 py-2 text-slate-400">Nothing yet</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
