/// <reference lib="esnext" />
// =========================================================================
// Entry of the userscript. Two homes:
// - x.com / twitter.com: install the fetch and XHR interceptor right away (document-start), then on a
//   profile page mount the badge; a run is started by its buttons, the Tampermonkey menu, the url hash
//   `#xsync=watch` that the viewer's 👀 opens the profile with (`full` and `incremental` of older links still work),
//   or a read command that ↻ in the viewer leaves in Tampermonkey storage (shared/command.ts)
// - the viewer (GitHub Pages or localhost): the postMessage bridge to Tampermonkey storage (bridge.ts)
// =========================================================================
import { COMMAND_KEY, freshCommand, readAllowed, readAtKey } from '../../shared/command';
import { handleFromPath, sameHandle, tabOfPath, type Post } from '../../shared/post';
import { WRITTEN_KEY } from '../../shared/written';
import { Badge, downloadJson } from './badge';
import { installViewerBridge } from './bridge';
import { makeNotice, NOTICE_KEY, NOTICE_OK_MS, NOTIFY_KEY, runNotice, VIEWER_KEY, viewerOnScreen, type NoticeLevel } from '../../shared/notice';
import { gmDel, gmGet, gmMenu, gmNotify, gmOnChange, gmSet, hasGM, KEYS, newId, scriptVersion, type Run, type RunMode, type StopReason } from './gm';
import { diag, installInterceptor } from './intercept';
import { isTimelineOperation, parseTimeline, parseUser, type AccountInfo } from './parse';
import { afterTab, freshPlan, isPlanTab, pathOf, PLAN_KEY, startPlan, TAB_NAME, type ReadPlan } from './plan';
import { pageKey, runSync, TimelineFeed } from './scroll';
import { loadSettings } from './settings';
import { fetchSsrPayloads } from './ssr';
import { openSettings } from './settings-ui';
import { DirectWriter, loadCreds } from './sheets-gm';
import { knownNewestId, markRun, recordRun, rememberRun, setStatus, sheetFrontier, Sink, unfinishedOf } from './sink';

const VERSION = scriptVersion();
const IS_X = /(^|\.)(x|twitter)\.com$/.test(location.hostname);

/** `watch`: the viewer's 👀, the same as 👀 in the badge; `full` and `incremental`: links of older viewers. */
type HashMode = RunMode | 'watch';
function readHashMode(): HashMode | null {
  const m = /[#&]xsync=(full|incremental|watch)/.exec(location.hash);
  if (!m) return null;
  try { history.replaceState(null, '', location.pathname + location.search); } catch { /* ignore */ }
  return m[1] === 'full' ? 'full' : m[1] === 'watch' ? 'watch' : 'incremental';
}

function onX(): void {
  const feed = new TimelineFeed();
  let currentHandle = '';
  let account: AccountInfo | null = null;
  // one GraphQL answer, whichever way it came: a request the page made (the interceptor) or one X rendered into the HTML (ssr.ts)
  const onPayload = (op: string, json: unknown): void => {
    if (op === 'UserByScreenName') { account = parseUser(json) || account; return; }
    // while a run goes, payloads are read for the run's account, whatever page X navigated to meanwhile
    const handle = (running && currentHandle) || handleFromPath(location.pathname) || '';
    if (!handle) return;
    const r = parseTimeline(json, handle);
    diag.parsed[op] = (diag.parsed[op] || 0) + r.posts.length;
    if (r.errors) diag.errors.push(`${op}: ${r.errors} entries threw`);
    if (r.account && (!account || account.handle === r.account.handle)) account = r.account;
    if (r.posts.length) feed.onTimeline(r.posts, pageKey(location.pathname));
  };
  const intercepted = installInterceptor(onPayload, (_op, status) => feed.onStatus(status));
  window.addEventListener('offline', () => feed.onOffline());
  /**
   * The first page of the tab on screen. X renders it into the HTML and makes no request for it (a freshly loaded profile,
   * or a tab it already has in memory), so the run would start from the rendered cards: the page is asked once more and
   * the answers inside it go the same way as intercepted ones. Returns how many posts that gave.
   */
  const readFirstPage = async (): Promise<number> => {
    const before = feed.waiting;
    const payloads = await fetchSsrPayloads(location.pathname);
    diag.ssr = payloads.length;
    payloads.forEach((json) => {
      const user = parseUser(json);
      if (user && sameHandle(user.handle, handleFromPath(location.pathname) || '')) account = account || user;
      onPayload('ssr', json);
    });
    return feed.waiting - before;
  };

  let running = false;
  let stopRequested = false;
  let lastRunPosts: Post[] = [];
  let elapsedTimer = 0;
  // Watch: the profile is reloaded every watchEveryMin minutes and the new posts synced, until Stop (kept in GM storage
  // so it survives the reload; X does not push new posts into an open profile page)
  type Watch = { handle: string; since: string };
  const watching = (): Watch | null => { const w = gmGet<Watch | null>(KEYS.watch, null); return w && sameHandle(w.handle, handleFromPath(location.pathname) || '') ? w : null; };
  let watchTimer = 0;
  let planTimer = 0; // the pause before the next profile tab of a read is opened (plan.ts)
  let bootTimer = 0; // a read the page load is about to start (the url hash, the next tab of a plan)
  let watchCountdown = 0;
  const scheduleWatch = () => {
    const w = watching();
    if (!w) return;
    const every = loadSettings().watchEveryMin;
    const due = Date.now() + every * 60_000;
    const tick = () => {
      const left = Math.max(0, due - Date.now());
      if (left <= 0) { location.reload(); return; }
      badge.setWatch(`watching since ${w.since.slice(11, 16)}\nnext check in ${Math.ceil(left / 60_000)} min`);
    };
    window.clearInterval(watchCountdown);
    watchCountdown = window.setInterval(tick, 10_000);
    tick();
  };
  const badge = new Badge({
    read: () => { void start('incremental'); },
    stop: () => {
      // between two profile tabs of a read: the walk ends here
      if (planTimer) { window.clearTimeout(planTimer); planTimer = 0; badge.setRunning(false); }
      gmDel(PLAN_KEY);
      stopRequested = true; gmDel(KEYS.watch); window.clearInterval(watchCountdown); window.clearTimeout(watchTimer); watchTimer = 0; badge.setWatch(''); badge.set(running ? 'stopping after this scroll…' : 'stopped');
    },
    // 👀 is a toggle: on = watch this profile (an incremental run now, then a reload every N minutes), off = end it
    watch: () => {
      if (!handleFromPath(location.pathname) || running) return;
      if (watching()) { gmDel(KEYS.watch); window.clearInterval(watchCountdown); window.clearTimeout(watchTimer); watchTimer = 0; badge.setWatch(''); badge.set('watch off'); return; }
      watchOn();
    },
    notify: () => { gmSet(NOTIFY_KEY, !notifying()); badge.notifying(notifying()); },
    settings: () => openSettings(() => badge.set('settings saved')),
    debug: () => downloadJson(`x-sync-debug-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`, {
      version: VERSION, url: location.href, handle: currentHandle, account, intercepted, running,
      settings: loadSettings(), apiPayloads: feed.apiPayloads, gm: hasGM(), ...diag,
    }),
    downloadJson: () => downloadJson(`x-${currentHandle || 'posts'}-${new Date().toISOString().slice(0, 10)}.json`, { version: VERSION, handle: currentHandle, account, posts: lastRunPosts }),
  }, VERSION);

  /** 👀 on (the badge's, or the viewer's through `#xsync=watch`): the watch mark for this profile and a read now; a profile already watched just reads. */
  function watchOn(): void {
    const h = handleFromPath(location.pathname);
    if (!h || running) return;
    if (!watching()) gmSet(KEYS.watch, { handle: h, since: new Date().toISOString() });
    if (planTimer) return; // between two profile tabs of a read: the walk goes on, Watch takes over at its end
    void start('incremental');
  }
  const startFromHash = (mode: HashMode): void => { if (mode === 'watch') watchOn(); else void start(mode); };

  // ↻ in the viewer (shared/command.ts): a fresh command for the profile this tab shows starts a normal read, which
  // walks the profile tabs like ⬇. A command for another profile is left to its tab; a read going on, or about to
  // start, already covers it. X does not scroll a hidden tab: a read taken in the background waits until it is shown
  const takeCommand = (raw: unknown): void => {
    const now = Date.now();
    const c = freshCommand(raw, now);
    const here = handleFromPath(location.pathname);
    if (!c || !here || !sameHandle(c.handle, here)) return;
    if (running || planTimer || bootTimer || watchTimer) return;
    if (!readAllowed(gmGet<unknown>(readAtKey(c.handle), null), now)) return; // another tab of this profile took it
    gmSet(readAtKey(c.handle), now);
    gmDel(COMMAND_KEY);
    window.clearInterval(watchCountdown); // a watched profile must not reload under this read; start() schedules Watch again at its end
    // the viewer waits a few seconds for a running status of the profile: say it at once, the read itself first
    // fetches the page and the sheet (sink.ts setStatus, the same shape start() uses)
    setStatus({ state: 'running', handle: here, mode: 'incremental', seen: 0, fresh: 0, started_at: new Date(now).toISOString(), message: 'asked by the viewer', stop_reason: '' });
    badge.set(`@${here}\nasked by the viewer: reading…`);
    void start('incremental');
  };

  const mountIfProfile = () => {
    const h = handleFromPath(location.pathname);
    if (h) {
      if (!sameHandle(h, currentHandle)) { currentHandle = h; if (!running) account = null; }
      badge.mount();
      badge.notifying(notifying());
      if (!running) badge.set(`profile @${h}${hasGM() ? '' : '\nTampermonkey storage unavailable'}${intercepted ? '' : '\nno api access: DOM fallback only'}`);
    } else if (!running) {
      badge.unmount();
      currentHandle = '';
    }
  };

  // a finished run or a failed write, only while 🔔 is on: ONE notification. The notice is left for the viewer (a popup
  // there); the browser notification goes out only when no viewer tab is on screen (its heartbeat, shared/notice.ts)
  const notifying = (): boolean => gmGet<boolean>(NOTIFY_KEY, false) === true;
  const announce = (what: { level: NoticeLevel; lines: string[] } | null): void => {
    if (!what || !notifying()) return;
    const notice = makeNotice(what.level, what.lines, Date.now());
    gmSet(NOTICE_KEY, notice);
    if (viewerOnScreen(gmGet<unknown>(VIEWER_KEY, null), Date.now())) return;
    gmNotify(what.level === 'error' ? '𝕏 sync: error' : '𝕏 sync', notice.lines.join('\n'), what.level === 'error' ? 0 : NOTICE_OK_MS);
  };

  /** `auto`: started by Watch after its reload, not by a button, the menu or the viewer. */
  // The plan is continued only in the browser tab that walks it (a mark in that tab's sessionStorage, which survives the
  // page loads of the walk): another x.com tab opened on the same profile meanwhile never starts reading by itself
  const PLAN_MARK = 'xsync.plan';
  const savePlan = (p: ReadPlan): void => { gmSet(PLAN_KEY, p); try { sessionStorage.setItem(PLAN_MARK, String(p.at)); } catch { /* blocked storage: the walk ends after this tab */ } };
  const planIsMine = (p: ReadPlan): boolean => { try { return sessionStorage.getItem(PLAN_MARK) === String(p.at); } catch { return false; } };

  async function start(mode: RunMode, auto = false, continued: ReadPlan | null = null): Promise<void> {
    const path = handleFromPath(location.pathname);
    if (!path || running) return;
    running = true;
    // the first page: what the interceptor caught for this very tab, else what X rendered into the page
    feed.keepOnly(pageKey(location.pathname));
    if (!feed.waiting) { badge.set(`@${path}\nreading the first page…`); await readFirstPage(); }
    // the tab is named with the case X shows (screen_name of the UserByScreenName answer), else the url's
    const handle = account && sameHandle(account.handle, path) ? account.display_handle : path;
    stopRequested = false;
    currentHandle = handle;
    const settings = loadSettings();
    const runId = newId('run');
    const sink = new Sink(handle, runId);
    const startedAt = new Date().toISOString();
    const t0 = Date.now();
    const tab = tabOfPath(location.pathname);
    // one read walks the profile tabs (plan.ts): this run is the plan's first tab, the next one is opened when it is done
    const walk = continued || startPlan(handle, tab, settings.tabs, mode, auto, Date.now());
    if (walk) savePlan(walk); else gmDel(PLAN_KEY);
    let newestId = mode === 'incremental' ? knownNewestId(handle, tab) : '';
    // direct writes when the viewer shared a fresh Google token (Tampermonkey storage), else the outbox
    let stored = 0;
    let inserted = 0;
    let updated = 0;
    let writeError = '';
    let runError = '';
    const creds = loadCreds();
    if (creds) {
      const w = new DirectWriter(creds, handle);
      try {
        await w.prepare();
        sink.writer = w;
        // the sheet decides how far a read goes: an empty or deleted tab means everything again
        if (mode === 'incremental') newestId = sheetFrontier(handle, tab, w.posts, unfinishedOf(handle, tab));
        sink.onWritten = (ins, upd, err) => {
          stored += ins + upd;
          inserted += ins;
          updated += upd;
          if (err) writeError = err;
          // the viewer, when open, rereads the tab it shows (shared/written.ts)
          if (ins + upd > 0) gmSet(WRITTEN_KEY, { at: Date.now(), handle, inserted: ins, updated: upd });
        };
      } catch (e) {
        writeError = e instanceof Error ? e.message : String(e);
      }
    }
    const effectiveMode: RunMode = mode === 'incremental' && !newestId ? 'full' : mode;
    markRun(handle, tab, effectiveMode, newestId);
    badge.setRunning(true);

    badge.setJsonAvailable(false);
    // the source is known while the run goes: a timeline response seen through the interceptor means graphql, else the DOM reader
    const liveSource = () => (feed.apiPayloads > 0 ? 'graphql' : sink.posts.size > 0 ? 'dom' : '…');
    const status = (state: 'running' | 'paused' | 'done', message: string, stop: StopReason | '' = '') =>
      setStatus({ state, handle, mode: effectiveMode, seen: sink.posts.size, fresh: sink.posts.size, started_at: startedAt, message: `${message ? `${message} · ` : ''}source: ${liveSource()}`, stop_reason: stop });
    let note = effectiveMode === 'full' && mode === 'incremental' ? 'nothing stored yet: full run' : '';
    // the badge text: one fact per line (owner: developer friendly, no ' · ' chains)
    const where = () => (sink.writer ? `${stored} in the sheet${writeError ? '\nwrite error, rest waits for the viewer' : ''}` : creds ? `sheet unreachable: ${writeError.slice(0, 60)}` : 'no Google token yet\nopen the viewer once, then the sheet is written from here');
    const paint = () => {
      const secs = Math.round((Date.now() - t0) / 1000);
      const hidden = document.visibilityState === 'hidden';
      badge.set(`@${handle}\nrunning: ${effectiveMode} (${liveSource()})${hidden ? '\npaused (tab hidden)' : ''}\n${sink.posts.size} posts, ${Math.floor(secs / 60)}m ${secs % 60}s\n${where()}${note ? `\n${note}` : ''}`);
    };
    elapsedTimer = window.setInterval(paint, 1000);
    status('running', note);
    let result: Awaited<ReturnType<typeof runSync>>;
    try {
      result = await runSync({
        handle, mode: effectiveMode, newestId, settings, sink,
        onProgress: (_seen, _fresh, n) => { if (n) note = n; paint(); status('running', note); },
        isStopped: () => stopRequested,
      }, feed);
    } catch (e) {
      result = { stop: 'stopped', source: 'none', sawFromApi: 0, sawFromDom: 0 };
      runError = e instanceof Error ? e.message : String(e);
      note = `error: ${runError}`;
    }
    window.clearInterval(elapsedTimer);
    // 0 posts and not stopped by hand: say what the interceptor and the page gave, so the owner's screenshot explains it
    if (!sink.posts.size && result.stop !== 'stopped') {
      const ops = Object.keys(diag.ops).filter((op) => isTimelineOperation(op) || /timeline|tweet/i.test(op));
      const cards = document.querySelectorAll('article').length;
      note = `why 0: api answers ${diag.payloads}, with posts ${feed.apiPayloads}${diag.pageHello ? '' : ', page hook silent'}\nops: ${ops.length ? ops.slice(0, 5).join(', ') : 'none'}\ncards on the page: ${cards}\npress 🐞 and send the file`;
    }
    sink.flush();
    await sink.done();
    rememberRun(handle, tab, sink.newestId, effectiveMode, result.stop, newestId);
    lastRunPosts = Array.from(sink.posts.values());
    const run: Run = {
      run_id: runId, handle, started_at: startedAt, finished_at: new Date().toISOString(), mode: effectiveMode,
      posts_seen: sink.posts.size, posts_new: sink.posts.size, stop_reason: result.stop, userscript_version: VERSION, source: result.source,
      stored_in_sheet: sink.writer ? stored : 0,
    };
    recordRun(run);
    // the walk goes on to the next profile tab, or ends here with ONE notification over every tab it read
    const step = walk ? afterTab(walk, { tab, stop: result.stop, posts: sink.posts.size, inserted, updated, failed: !!(runError || writeError) }, Date.now()) : null;
    const sums = step ? step.plan : { posts: sink.posts.size, inserted, updated };
    if (step && step.next) savePlan(step.plan);
    else {
      gmDel(PLAN_KEY);
      announce(runNotice({ handle, posts: sums.posts, inserted: sums.inserted, updated: sums.updated, direct: !!sink.writer, stop: result.stop, error: runError || writeError, auto }));
    }
    status('done', note, result.stop);
    running = false;
    badge.setRunning(false);
    badge.setJsonAvailable(lastRunPosts.length > 0);
    badge.set(`@${handle}\ndone: ${result.stop.replace(/_/g, ' ')}\n${sink.posts.size} posts (${result.source})\n${where()}${note ? `\n${note}` : ''}\n${sink.writer && !writeError ? 'open the viewer to see them' : 'open the viewer to store them'}`);
    if (step && step.next) {
      const next = step.next;
      const secs = Math.max(1, Math.round(settings.restMinSec + Math.random() * (settings.restMaxSec - settings.restMinSec)));
      badge.setRunning(true); // 🛑 stays live: it ends the walk
      badge.set(`@${handle}\n${isPlanTab(tab) ? TAB_NAME[tab] : 'tab'} done: ${sink.posts.size} posts (${result.source})\n${where()}\nnext: ${TAB_NAME[next]} in ${secs} s`);
      planTimer = window.setTimeout(() => { planTimer = 0; location.href = pathOf(handle, next); }, secs * 1000);
      return;
    }
    scheduleWatch();
  }

  const boot = () => {
    mountIfProfile();
    gmOnChange(NOTIFY_KEY, () => badge.notifying(notifying())); // switched in the viewer's Setup
    // Watch ended from the viewer's 👀 (or in another x.com tab): no more reloads here, the badge says so
    gmOnChange(KEYS.watch, () => { if (watching()) return; window.clearInterval(watchCountdown); window.clearTimeout(watchTimer); watchTimer = 0; badge.setWatch(''); });
    gmMenu('X sync: read this profile (new posts; everything when the sheet has none)', () => { void start('incremental'); });
    gmMenu('X sync: read everything again, down to the oldest post', () => { void start('full'); });
    gmMenu('X sync: settings', () => openSettings(() => badge.set('settings saved')));
    const hashMode = readHashMode();
    // a read on its way through the profile tabs opened this page; a plan for another page or an old one is dropped
    const stored = freshPlan(gmGet<unknown>(PLAN_KEY, null), handleFromPath(location.pathname) || '', Date.now());
    const plan = stored && planIsMine(stored) ? stored : null;
    if (hashMode) bootTimer = window.setTimeout(() => { bootTimer = 0; startFromHash(hashMode); }, 2500); // let the first timeline request answer
    else if (plan && plan.tabs[0] === tabOfPath(location.pathname)) bootTimer = window.setTimeout(() => { bootTimer = 0; void start(plan.mode, plan.auto, plan); }, 2500); // the next profile tab of a read
    else if (watching()) watchTimer = window.setTimeout(() => { watchTimer = 0; void start('incremental', true); }, 2500); // a watched profile just reloaded itself
    // 👀 in the viewer again while this tab is its named window on the same profile: only the hash changes, no page load
    window.addEventListener('hashchange', () => { const m = readHashMode(); if (m) startFromHash(m); });
    // ↻ in the viewer: only commands that come while this tab is open, never one stored before it loaded
    gmOnChange(COMMAND_KEY, takeCommand);
    // X is a single page app: watch the url
    let lastPath = location.pathname;
    setInterval(() => {
      if (location.pathname !== lastPath) { lastPath = location.pathname; mountIfProfile(); }
    }, 800);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
}

if (IS_X) onX();
else installViewerBridge(VERSION);
