/// <reference lib="esnext" />
// =========================================================================
// X Feed Sheets: the viewer of daggerok/twitter (GitHub Pages, no backend), the daggerok/youtube shell.
//
// - Sticky toolbar: the 𝕏 mark, the handle input (Enter or ➕ adds an account), borderless icon buttons:
//   🚀 Get started (only while a step is open), ⚙️ settings (slides open), status dots (userscript, Google) that toggle the log,
//   👀 the profile on x.com, ☁️ connect / 🔌 disconnect, ↻ reload the account from the sheet and ask the x.com tab to read it,
//   Export (a tray icon, CSV or JSON), 🇺🇸 / 🇷🇺 language (src/app/i18n.ts), 🌙 / ☀ theme
// - Settings (the fidelity-accounts panel, src/ui/SettingsPanel.tsx): 🚀 Get started with the open steps (src/app/setup.ts),
//   Google Sheets (account, spreadsheet, masked fields), the script and the posts files, User preferences, Reset.
//   Client ID and spreadsheet id stay in localStorage, the Google token too until it expires (src/gis.ts)
// - Accounts: one Google Sheet tab `X-<handle>` per account; 👀 opens the profile on x.com in one named tab with
//   `#xsync=watch`, the userscript reads it (and keeps watching) and writes the tab itself; ↻ later asks that tab to read
//   again (shared/command.ts, at most once in 10 minutes per profile). Posts it could not write wait in Tampermonkey
//   storage; the same userscript on this page hands them over (src/bridge.ts) and they are merged into the tab (mergePosts)
// - Feed: filters (account, type, dates, media, search, sort), cards, CSV and JSON export of the filtered view
// Same look as credit-cards-reports (Tailwind 4, slate palette); every localStorage access in try/catch.
// =========================================================================
import * as React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { mergePosts, newestIds, sameHandle, type GoogleCreds, type Post } from '../../shared/post';
import { refusedMinutes, TAKE_WAIT_MS, type CommandAnswer } from '../../shared/command';
import { pushNotice, type Notice } from '../../shared/notice';
import { reloadDelay, type Written } from '../../shared/written';
import { download } from '../app/browser';
import { loadConfig, REPO_URL, saveConfig, USERSCRIPT_URL, type Config } from '../app/config';
import { quietPointerFocus } from '../app/focus';
import { errorText, fmtDate } from '../app/format';
import { locale, t } from '../app/i18n';
import { cachePosts, cleanHandle, exportName, isHandle, loadCachedPosts } from '../app/posts';
import { dropHidden, flushPending, keepHidden, keepPosts, pendingHandles, pendingOf, withPending, type Pending } from '../app/pending';
import { PANEL_LOG_KEY, PANEL_SETUP_KEY } from '../app/reset';
import { autoOpen, laterThisSession, saidLater, setupDone, setupState, showRocket, type SetupState } from '../app/setup';
import { CURRENT_KEY, FILTERS_KEY, lsGet, lsJson, lsSet, SCALE_KEY } from '../app/storage';
import { PAGE_SIZE, scaleFrom, sliderToScale, tableFrom } from '../app/view';
import { APP_VERSION } from '../app/version';
import { ackBatches, askRead, connectBridge, sendMeta, stopWatch, type Batch, type Run, type Status } from '../bridge';
import { applyTable, postsFromJson, toCsv, type TableState } from '../filters';
import { fetchEmail, GoogleSession } from '../gis';
import { useTheme } from './useTheme';
import { createSpreadsheet, ensureTab, existingTab, handleOfTab, listTabs, readPosts, spreadsheetId, tabOf, writeHidden, writePostHidden, writePosts } from '../sheets';
import { Feed } from './Feed';
import { Lightbox, type LightboxItem } from './Lightbox';
import { watchScrollFade } from '../app/scroll-fade';
import { LogConsole, type LogLine } from './LogConsole';
import { Notices } from './Notices';
import { Rich } from './Rich';
import { ScriptUpdateBubble } from './ScriptUpdateBubble';
import { SettingsPanel, SettingsResets } from './SettingsPanel';
import { SlidePanel } from './SlidePanel';
import { Toolbar } from './Toolbar';
import { useLang } from './useLang';

// ---- 2. App (one account at a time, like one channel in youtube) --------------------------------------

/** The name of the one x.com window 👀 opens and reuses. */
const X_WINDOW = 'xsync-x';

export function App() {
  const language = useLang(); // a switch draws the whole viewer again in the other language
  const theme = useTheme(); // light, dark or system (Auto follows the OS setting live)
  const [cfg, setCfg] = useState<Config>(loadConfig);
  // the open panels survive a reload (owner: the debug console open before a refresh is open after it). ⚙️ Settings
  // remember only what a click did; on a browser with nothing set up they slide down by themselves once the page settled
  const [showSettings, setShowSettings] = useState(() => lsGet(PANEL_SETUP_KEY) === 'open');
  const [showLog, setShowLog] = useState(() => lsGet(PANEL_LOG_KEY) === 'open');
  const [expandSetup, setExpandSetup] = useState(0); // 🚀: open ⚙️ with Get started unfolded
  const [current, setCurrent] = useState(() => lsGet(CURRENT_KEY) || '');
  const [handle, setHandle] = useState(() => cleanHandle(lsGet(CURRENT_KEY) || ''));
  const [posts, setPosts] = useState<Post[]>([]);
  const [readingCopy, setReadingCopy] = useState(!!handle); // the local copy is on its way (showCopy)
  const [fromSheet, setFromSheet] = useState(false);
  const [table, setTable] = useState<TableState>(() => tableFrom(lsJson<Partial<TableState>>(FILTERS_KEY, {})));
  const [shown, setShown] = useState(PAGE_SIZE);
  const [scaleSlider, setScaleSlider] = useState(() => scaleFrom(lsGet(SCALE_KEY)));
  const scale = sliderToScale(scaleSlider);
  const [email, setEmail] = useState('');
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [log, setLog] = useState<LogLine[]>([]);
  const [scriptVersion, setScriptVersion] = useState('');
  const [stamp, setStamp] = useState(''); // the DOM mark the userscript leaves even when its messages do not arrive
  const [settled, setSettled] = useState(false); // 2.5 s after load: only then a missing hello is worth a hint
  const [outbox, setOutbox] = useState<Batch[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [runStatus, setRunStatus] = useState<Status>(null);
  const [notifyOn, setNotifyOn] = useState(false);          // 🔔 as the userscript keeps it (shared/notice.ts)
  const [notices, setNotices] = useState<Notice[]>([]);     // the popups on screen, oldest first
  const closeNotice = useCallback((n: Notice) => setNotices((l) => l.filter((x) => x !== n)), []);
  const [sheetTitle, setSheetTitle] = useState('');
  const cfgRef = useRef(cfg);
  cfgRef.current = cfg;
  const handleRef = useRef(handle);
  handleRef.current = handle;
  const session = useRef(new GoogleSession(() => cfgRef.current.clientId, () => cfgRef.current.lastAccountEmail));
  const storing = useRef(false);
  const lane = useRef<Promise<void>>(Promise.resolve()); // the last sheet operation asked for (withSheet)
  const fileInput = useRef<HTMLInputElement>(null);
  const sentinel = useRef<HTMLTableRowElement>(null);

  const postsRef = useRef<Post[]>([]);                  // the posts on screen, for what runs after an await
  const copyRead = useRef<Promise<void> | null>(null);  // the read of the local copy under way, null once posts are shown
  const marks = useRef(0);                              // counts the 🙈 clicks (publish)

  const say = useCallback((msg: string) => {
    setLog((l) => [{ ts: new Date().toLocaleTimeString(locale()), msg }, ...l].slice(0, 200));
  }, []);

  useEffect(() => quietPointerFocus(), []);
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  useEffect(() => { saveConfig(cfg); }, [cfg]);
  useEffect(() => { lsSet(CURRENT_KEY, current); }, [current]);
  useEffect(() => { lsSet(SCALE_KEY, String(scaleSlider)); }, [scaleSlider]);
  useEffect(() => { lsSet(PANEL_LOG_KEY, showLog ? 'open' : 'closed'); }, [showLog]);
  useEffect(() => { lsSet(FILTERS_KEY, JSON.stringify(table)); setShown(PAGE_SIZE); }, [table]);

  const sid = spreadsheetId(cfg.spreadsheetId);
  const isBusy = !!busy;

  // the Google token, its expiry and the spreadsheet id go to the userscript through a DOM attribute of this page
  // (the script polls it and keeps it in Tampermonkey storage, so the x.com side writes the sheet directly)
  useEffect(() => {
    const share = () => {
      const t = session.current.peek();
      const id = spreadsheetId(cfgRef.current.spreadsheetId);
      const creds: GoogleCreds | null = t && id ? { token: t.value, expiresAt: t.expiresAt, spreadsheetId: id, email: cfgRef.current.lastAccountEmail } : null;
      const next = creds ? JSON.stringify(creds) : '';
      if (document.documentElement.dataset.xsyncGoogle !== next) document.documentElement.dataset.xsyncGoogle = next;
    };
    share();
    const timer = window.setInterval(share, 3000);
    return () => window.clearInterval(timer);
  }, [connected, cfg.spreadsheetId]);

  // ---- Google ----
  const connect = useCallback(async (interactive: boolean) => {
    try {
      setBusy(t('Connecting to Google…'));
      const token = await session.current.get(interactive, interactive);
      setConnected(true);
      try {
        const mail = await fetchEmail(token);
        setEmail(mail);
        if (mail) setCfg((c) => ({ ...c, lastAccountEmail: mail }));
      } catch { setEmail(cfgRef.current.lastAccountEmail); }
      say(`✅ ${interactive ? t('Connected to Google') : t('Google session renewed')}`);
      setError('');
      return true;
    } catch (e) {
      setConnected(false);
      if (interactive) setError(t('Google sign-in failed: {error}', { error: errorText(e) }));
      say(`❌ ${t('Google auth: {error}', { error: errorText(e) })}`);
      return false;
    } finally {
      setBusy('');
    }
  }, [say]);

  const disconnect = useCallback(() => {
    session.current.disconnect();
    setConnected(false);
    setEmail('');
    setCfg((c) => ({ ...c, lastAccountEmail: '' }));
    say(`🔌 ${t('Disconnected from Google')}`);
  }, [say]);

  // zero-click: a browser that was connected before keeps its sign-in until the token expires (no Google window at all),
  // after that the token is renewed silently on load
  useEffect(() => {
    if (!cfg.clientId || !cfg.lastAccountEmail || connected || session.current.disabled) return;
    if (session.current.restore()) { setConnected(true); setEmail(cfg.lastAccountEmail); say(`✅ ${t('Connected to Google (saved sign-in)')}`); return; }
    void connect(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const withSheet = useCallback(async <T,>(label: string, op: (token: string, id: string) => Promise<T>): Promise<T | null> => {
    const id = spreadsheetId(cfgRef.current.spreadsheetId);
    if (!id) { setError(t('Paste the spreadsheet url in Settings first')); lsSet(PANEL_SETUP_KEY, 'open'); setShowSettings(true); return null; }
    // one sheet operation at a time: a store rewrites the whole tab from the rows it read, a second one in between would be lost
    const before = lane.current;
    let done = () => { /* set by the promise below */ };
    lane.current = new Promise<void>((resolve) => { done = resolve; });
    await before;
    setBusy(label);
    try {
      const r = await session.current.run((token) => op(token, id));
      setConnected(true);
      setError('');
      return r;
    } catch (e) {
      setError(`${label}: ${errorText(e)}`);
      say(`❌ ${label}: ${errorText(e)}`);
      return null;
    } finally {
      setBusy('');
      done();
    }
  }, [say]);

  /** Puts posts on screen; a local copy still being read is older than them and is dropped. */
  const show = useCallback((list: Post[]) => {
    copyRead.current = null;
    postsRef.current = list;
    setPosts(list);
    setReadingCopy(false);
  }, []);
  /** The local copy of an account on screen, unless something newer is shown before it is read. */
  const showCopy = useCallback((h: string) => {
    show([]);
    if (!h) return;
    const mine: Promise<void> = loadCachedPosts(h).then(
      (list) => { if (copyRead.current === mine) show(list); },
      (e) => {
        if (copyRead.current !== mine) return;
        show([]);
        setError(t('This browser could not read its copy of the posts of @{handle}: {error}', { handle: h, error: errorText(e) }));
      },
    );
    copyRead.current = mine;
    setReadingCopy(true);
  }, [show]);
  useEffect(() => { showCopy(handleRef.current); }, [showCopy]);
  const keepCopy = useCallback(async (h: string, list: Post[]) => {
    if (!await cachePosts(h, list)) setError(t('This browser could not save its copy of the posts of @{handle}: after a reload older posts may show here', { handle: h }));
  }, []);

  /** Posts of an account after a read or a write: with what still waits for the sheet (src/app/pending.ts), cached, shown when it is the current one, newest id to the userscript. */
  const publish = useCallback(async (h: string, own: Post[], sheet: boolean) => {
    const list = own.filter((p) => sameHandle(p.handle, h)); // rows of another author (a leak of older userscripts) stay out of the feed
    sendMeta(h, newestIds(list), list.length);
    let seen = 0;
    let waiting: Pending | null = null;
    do { seen = marks.current; waiting = await pendingOf(h); } while (seen !== marks.current); // 🙈 clicked meanwhile: read again
    const all = withPending(list, waiting);
    if (sameHandle(h, handleRef.current)) { show(all); setFromSheet(sheet); }
    await keepCopy(h, all);
  }, [show, keepCopy]);

  /** The handle in the toolbar field; an invalid one shows an error and gives null. */
  const readField = useCallback((): string | null => {
    const h = cleanHandle(current);
    if (!isHandle(h)) { setError(t('Type an X profile link or @handle (1 to 15 letters, digits or _)')); return null; }
    if (!sameHandle(h, handleRef.current)) {
      handleRef.current = h;
      setHandle(h);
      showCopy(h);
      setFromSheet(false);
    }
    return h;
  }, [current, showCopy]);

  const loadFromSheet = useCallback(async (h: string, quiet = false): Promise<Post[] | null> => {
    // reading never creates the tab: a mistyped name would leave an empty one; the first write makes it
    let missing = false;
    const list = await withSheet(t('Loading @{handle}', { handle: h }), async (token, id) => {
      const tab = await existingTab(token, id, tabOf(h));
      missing = !tab;
      return tab ? readPosts(token, id, tab) : [];
    });
    if (list) {
      await publish(h, list, true);
      if (!quiet) say(`☁️ ${missing ? t('@{handle}: no tab in the sheet yet, it appears with the first stored post', { handle: h }) : t('Loaded {n} posts of @{handle} from tab {tab}', { n: list.length, handle: h, tab: tabOf(h) })}`);
    }
    return list;
  }, [withSheet, publish, say]);

  /** Captured posts (userscript batches or a JSON import) merged into the tab of their account. */
  const storePosts = useCallback(async (h: string, captured: Post[]): Promise<boolean> => {
    const r = await withSheet(t('Storing {n} posts of @{handle}', { n: captured.length, handle: h }), async (token, id) => {
      const tab = await ensureTab(token, id, tabOf(h));
      const stored = await readPosts(token, id, tab);
      const merged = mergePosts(stored.filter((p) => sameHandle(p.handle, h)), captured.filter((p) => sameHandle(p.handle, h)));
      await writePosts(token, id, tab, merged.posts);
      return merged;
    });
    if (!r) return false;
    await publish(h, r.posts, true);
    say(`☁️ ${t('@{handle}: {inserted} new, {updated} updated, {total} in tab {tab}', { handle: h, inserted: r.inserted, updated: r.updated, total: r.posts.length, tab: tabOf(h) })}`);
    return true;
  }, [withSheet, publish, say]);

  /** Posts imported and 🙈 marks set without a connection go to the tab of their account; what fails keeps waiting. */
  const storePending = useCallback((h: string): Promise<boolean> => flushPending(h, {
    store: storePosts,
    hide: async (handle, marks) => {
      const n = Object.keys(marks).length;
      const ok = await withSheet(t('Storing {n} 🙈 marks of @{handle}', { n, handle }), async (token, id) => {
        await writeHidden(token, id, await ensureTab(token, id, tabOf(handle)), marks);
        return true;
      });
      if (ok) say(`🙈 ${t('@{handle}: {n} marks set before are in the sheet now', { handle, n })}`);
      return !!ok;
    },
  }), [storePosts, withSheet, say]);

  /** Enter or ↻: show the stored posts of the handle in the field; gives the handle, null when the field holds none. */
  const load = useCallback(async (): Promise<string | null> => {
    const h = readField();
    if (!h) return null;
    if (connected && sid) { await storePending(h); await loadFromSheet(h); }
    else {
      await copyRead.current;
      say(`💾 ${t('@{handle}: {n} posts from the local copy (connect Google for the sheet)', { handle: h, n: postsRef.current.length })}`);
    }
    return h;
  }, [readField, connected, sid, storePending, loadFromSheet, say]);

  // ↻ only (never on load or Enter): after the reread, an open x.com tab of the profile is asked to read it
  // (shared/command.ts). The script on this page answers at once; an accepted ask is taken when a running status of
  // the profile comes within TAKE_WAIT_MS after the ask, else no x.com tab shows that profile. The ask is noted before it
  // is posted: the tab's status may come before the answer
  const asked = useRef<{ handle: string; timer: number; taken: boolean } | null>(null);
  const forgetAsk = () => { if (asked.current) window.clearTimeout(asked.current.timer); asked.current = null; };
  const refresh = useCallback(async () => {
    const h = await load();
    if (!h || !scriptVersion) return;
    forgetAsk();
    asked.current = { handle: h, timer: 0, taken: false };
    askRead(h);
  }, [load, scriptVersion]);
  const onCommand = useRef<(a: CommandAnswer) => void>(() => { /* set below, once say exists */ });
  onCommand.current = (a) => {
    const mine = asked.current && sameHandle(asked.current.handle, a.handle) ? asked.current : null;
    if (!a.accepted) {
      if (mine) forgetAsk();
      const m = refusedMinutes(a.waitMs);
      say(`⏳ ${t('x.com read @{handle} {ago} min ago, the next read is possible in {left} min', { handle: a.handle, ago: m.ago, left: m.left })}`);
      return;
    }
    say(`↻ ${t('Asked x.com to read @{handle}', { handle: a.handle })}`);
    if (!mine) return; // asked by another page of this site: not watched here
    if (mine.taken) { forgetAsk(); return; }
    mine.timer = window.setTimeout(() => {
      asked.current = null;
      say(`👀 ${t('No x.com tab took it: none is open on @{handle}, 👀 opens one', { handle: a.handle })}`);
    }, TAKE_WAIT_MS);
  };
  const onStatus = (s: Status) => {
    setRunStatus(s);
    const a = asked.current;
    if (!a || !s || s.state !== 'running' || !sameHandle(s.handle, a.handle)) return;
    if (a.timer) forgetAsk(); else a.taken = true; // before the answer: the answer then starts no wait
  };
  const onStatusRef = useRef(onStatus);
  onStatusRef.current = onStatus;
  useEffect(() => () => forgetAsk(), []);

  useEffect(() => { const t = window.setTimeout(() => setSettled(true), 2500); return () => window.clearTimeout(t); }, []);
  useEffect(() => {
    const read = () => setStamp(document.documentElement.dataset.xsync || '');
    read();
    const t = window.setInterval(read, 1000);
    return () => window.clearInterval(t);
  }, []);

  // ---- userscript bridge ----
  useEffect(() => connectBridge({
    hello: (v) => { setScriptVersion(v); },
    outbox: (b) => setOutbox(b),
    runs: (r) => setRuns(r),
    status: (s) => onStatusRef.current(s),
    command: (a) => onCommand.current(a),
    written: (w) => onWritten.current(w),
    notify: (on) => setNotifyOn(on),
    watch: (h) => setWatched(h),
    notice: (n) => setNotices((l) => pushNotice(l, n)),
  }), []);

  // The userscript wrote rows to a tab from x.com (shared/written.ts): the tab on screen is reread, at most once a
  // minute while a run goes on writing and once more after its last batch; one log line says what came since the last reread
  const lastReload = useRef(0);
  const reloadTimer = useRef(0);
  const sinceReload = useRef({ inserted: 0, updated: 0 });
  const onWritten = useRef<(w: Written) => void>(() => { /* set below, once loadFromSheet exists */ });
  onWritten.current = (w) => {
    if (!sameHandle(w.handle, handleRef.current) || !connected || !sid) return;
    sinceReload.current = { inserted: sinceReload.current.inserted + w.inserted, updated: sinceReload.current.updated + w.updated };
    if (reloadTimer.current) return; // a reread is already waiting: it takes these rows too
    reloadTimer.current = window.setTimeout(() => {
      reloadTimer.current = 0;
      lastReload.current = Date.now();
      const got = sinceReload.current;
      sinceReload.current = { inserted: 0, updated: 0 };
      const h = handleRef.current;
      void loadFromSheet(h, true).then((list) => { if (list) say(`☁️ ${t('@{handle}: the sheet was updated from x.com ({inserted} new, {updated} updated), {total} posts shown', { handle: h, inserted: got.inserted, updated: got.updated, total: list.length })}`); });
    }, reloadDelay(Date.now(), lastReload.current) || 1);
  };
  useEffect(() => () => window.clearTimeout(reloadTimer.current), []);

  const storeOutbox = useCallback(async () => {
    if (storing.current || !outbox.length) return;
    storing.current = true;
    try {
      const byHandle = new Map<string, { ids: string[]; posts: Post[] }>();
      outbox.forEach((b) => {
        const g = byHandle.get(b.handle) || { ids: [], posts: [] };
        g.ids.push(b.id);
        g.posts.push(...b.posts);
        byHandle.set(b.handle, g);
      });
      const entries = Array.from(byHandle.entries());
      for (let i = 0; i < entries.length; i += 1) {
        const [h, g] = entries[i];
        const ok = await storePosts(h, g.posts);
        if (!ok) break;
        ackBatches(g.ids);
      }
    } finally {
      storing.current = false;
    }
  }, [outbox, storePosts]);

  const seenRun = useRef('');
  useEffect(() => {
    const last = runs.filter((r) => sameHandle(r.handle, handleRef.current) && r.finished_at).sort((a, b) => (a.finished_at < b.finished_at ? 1 : -1))[0];
    if (!last || last.run_id === seenRun.current) return;
    seenRun.current = last.run_id;
    // a userscript older than 2.5.0 leaves no mark per batch: the end of its run is the only sign
    if (connected && sid && last.stored_in_sheet && !reloadTimer.current && Date.now() - lastReload.current > 5_000) void loadFromSheet(handleRef.current, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runs]);

  const outboxCount = outbox.reduce((n, b) => n + b.posts.length, 0);
  const canStore = connected && !!sid && !session.current.disabled;
  useEffect(() => {
    if (outboxCount && canStore) void storeOutbox();
  }, [outboxCount, canStore, storeOutbox]);

  // after a connect, first what waited for it goes to the sheet, then the current account comes from its tab
  useEffect(() => {
    if (!connected || !sid) return;
    void (async () => {
      const waiting = await pendingHandles();
      for (let i = 0; i < waiting.length; i += 1) if (!await storePending(waiting[i])) break;
      if (handleRef.current && !fromSheet) await loadFromSheet(handleRef.current, true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected, sid]);

  // ---- 👀 x.com ----
  // one named window, reused (fidelity-accounts openFidelity): pressed twice it is the same tab. No `noopener`: with it
  // the browser opens a new window every time. On x.com `#xsync=watch` is 👀 of the badge: Watch on and a read now
  const [watched, setWatched] = useState(''); // the profile Watch is on for, as the userscript keeps it ('' = off)
  const endWatch = useCallback(() => {
    stopWatch();
    say(`👀 ${t('Watch is off: the x.com tab stops checking for new posts')}`);
  }, [say]);
  const openX = useCallback(async () => {
    const h = readField();
    if (!h) return;
    say(`👀 ${t('@{handle} opens on x.com: the badge there reads the new posts and keeps watching', { handle: h })}`);
    window.open(`https://x.com/${h}#xsync=watch`, X_WINDOW); // before any await: a browser may block a window opened after the click
    if (copyRead.current) await copyRead.current; // milliseconds, x.com takes longer to load
    if (!sameHandle(h, handleRef.current)) return; // another account was typed meanwhile
    const list = postsRef.current;
    sendMeta(h, newestIds(list), list.length);
  }, [readField, say]);

  const createSheet = useCallback(async () => {
    try {
      setBusy(t('Creating the spreadsheet…'));
      const token = await session.current.get(true, true);
      setConnected(true);
      const r = await createSpreadsheet(token, 'X Feed Sheets');
      setCfg((c) => ({ ...c, spreadsheetId: r.id }));
      say(`📄 ${t('Created {url}', { url: r.url })}`);
      setError('');
    } catch (e) {
      setError(t('Create spreadsheet: {error}', { error: errorText(e) }));
    } finally {
      setBusy('');
    }
  }, [say]);

  const listSheet = useCallback(async () => {
    const r = await withSheet(t('Reading the spreadsheet'), (token, id) => listTabs(token, id));
    if (!r) return;
    setSheetTitle(r.title);
    const found = r.tabs.map((t) => handleOfTab(t.title)).filter((h): h is string => !!h && isHandle(h));
    say(`📄 ${t('"{title}": {count} tabs, accounts: {accounts}', { title: r.title, count: r.tabs.length, accounts: found.length ? found.map((h) => `@${h}`).join(', ') : t('none yet') })}`);
  }, [withSheet, say]);

  const importJson = useCallback(async (file: File) => {
    try {
      const list = postsFromJson(await file.text());
      if (!list.length) { setError(t('No posts in that file')); return; }
      const byHandle = new Map<string, Post[]>();
      list.forEach((p) => byHandle.set(p.handle, [...(byHandle.get(p.handle) || []), p]));
      const entries = Array.from(byHandle.entries());
      for (let i = 0; i < entries.length; i += 1) {
        const [h, items] = entries[i];
        if (canStore && await storePosts(h, items)) continue;
        const kept = await keepPosts(h, items);
        const merged = mergePosts(await loadCachedPosts(h).catch(() => []), items);
        await publish(h, merged.posts, false);
        if (!kept) setError(t('This browser has no room to keep the import of @{handle}: connect Google, then import the file again', { handle: h }));
        else if (!canStore) {
          say(`💾 ${t('@{handle}: {inserted} new kept locally (connect Google to store them)', { handle: h, inserted: merged.inserted })}`);
        }
      }
      const first = entries[0][0];
      if (!handleRef.current) { setCurrent(`https://x.com/${first}`); handleRef.current = first; setHandle(first); showCopy(first); }
    } catch (e) {
      setError(t('Import: {error}', { error: errorText(e) }));
    }
  }, [canStore, storePosts, publish, showCopy, say]);

  /** The crossed eye: hide a post from the feed (or bring it back); only its `hidden` cell is written, the rest untouched. */
  const toggleHidden = useCallback(async (post: Post) => {
    const next = { ...post, hidden: !post.hidden };
    const list = postsRef.current.map((p) => (p.id === post.id ? next : p));
    show(list);
    const h = handleRef.current;
    marks.current += 1;
    const [kept] = await Promise.all([keepHidden(h, post.id, next.hidden), keepCopy(h, list)]); // the mark waits until the sheet has it
    if (!connected || !sid) {
      if (!kept) { setError(t('This browser has no room to keep the mark: connect Google first')); return; }
      say(next.hidden ? t('🙈 Hidden locally: connect Google to keep it in the sheet') : t('👁 Visible again locally: connect Google to keep it in the sheet'));
      return;
    }
    const ok = await withSheet(next.hidden ? t('Hiding post {id}', { id: post.id }) : t('Showing post {id}', { id: post.id }), async (token, id) => { await writePostHidden(token, id, await ensureTab(token, id, tabOf(h)), next); return true; });
    if (!ok) return;
    await dropHidden(h, { [post.id]: next.hidden });
    say(next.hidden ? t('🙈 Hidden: {url}', { url: post.url }) : t('👁 Visible again: {url}', { url: post.url }));
  }, [show, keepCopy, connected, sid, withSheet, say]);

  // ---- feed (the table, its column filters and sorting: ./Feed.tsx) ----
  const feed = useMemo(() => applyTable(posts, table, fmtDate), [posts, table]);
  const [lightbox, setLightbox] = useState<{ items: LightboxItem[]; index: number } | null>(null);
  const visible = feed.slice(0, shown);
  // infinite scroll: the next 50 cards mount when the middle of the last page comes near the viewport, so the end is never reached
  const sentinelAt = Math.max(0, visible.length - Math.ceil(PAGE_SIZE / 2)) - 1;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || feed.length <= shown) return undefined;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setShown((s) => Math.min(s + PAGE_SIZE, feed.length));
    }, { rootMargin: '600px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [feed.length, shown]);
  const lastRun = runs.filter((r) => sameHandle(r.handle, handle)).sort((a, b) => (a.finished_at < b.finished_at ? 1 : -1))[0];
  const exportCsv = () => download(exportName(handle, 'csv', new Date()), toCsv(feed), 'text/csv');
  const exportJson = () => download(exportName(handle, 'json', new Date()), JSON.stringify({ posts: feed }, null, 2), 'application/json');

  // ---- setup: 🚀 Get started and ⚙️ Settings (the fidelity-accounts navbar) ----
  const userscript = scriptVersion || stamp; // its hello, or the mark it leaves on <html> when its messages do not arrive
  const setup: SetupState = setupState({ clientId: cfg.clientId, connected, spreadsheetId: sid, script: userscript, handle, posts: readingCopy ? 1 : posts.length }); // a copy still being read counts as posts: no step flashes on load
  const done = setupDone(setup);
  const setupRef = useRef(setup);
  setupRef.current = setup;
  const autoOpened = useRef(false);
  // once the page settled (the script's mark comes a moment after load), a browser with nothing set up gets ⚙️ by itself,
  // unless ✕ closed them earlier in this session; they slide up by themselves once every step is done
  useEffect(() => { if (settled && autoOpen(setupRef.current, saidLater())) { autoOpened.current = true; setShowSettings(true); } }, [settled]);
  useEffect(() => { if (done && autoOpened.current) { autoOpened.current = false; setShowSettings(false); } }, [done]);
  const rememberPanel = (open: boolean) => lsSet(PANEL_SETUP_KEY, open ? 'open' : 'closed');
  const closeSettings = () => { if (autoOpened.current && !done) laterThisSession(); autoOpened.current = false; rememberPanel(false); setShowSettings(false); };
  const toggleSettings = () => { if (showSettings) closeSettings(); else { rememberPanel(true); setShowSettings(true); } };
  const openSetup = () => { rememberPanel(true); setShowSettings(true); setExpandSetup((n) => n + 1); };
  // Enter in a Get started field: the panel slides up and the feed shows (fidelity-accounts)
  const onSettingsKey = (e: React.KeyboardEvent) => {
    const el = e.target as HTMLElement;
    if (e.key === 'Enter' && el.tagName === 'INPUT' && el.closest('[data-get-started]')) closeSettings();
  };
  const fieldHandle = isHandle(cleanHandle(current)) ? cleanHandle(current) : '';

  return (
    <div className="h-dvh flex flex-col">
      {/* toolbar, the youtube one: field, settings, status dots, update, full refresh, cloud, attach, export, theme */}
      <div className="sticky top-0 z-50 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md" data-notices-box>
        {/* the 🔔 popups lie over the right end of the toolbar (src/ui/Notices.tsx) */}
        <Notices list={notices} onClose={closeNotice} />
        <div className="px-4">
          <div className="relative">
            <Toolbar
              current={current} setCurrent={setCurrent} load={load} rocket={showRocket(settled, setup)} onRocket={openSetup} showSettings={showSettings} onSettings={toggleSettings} showLog={showLog} setShowLog={setShowLog} log={log}
              scriptVersion={scriptVersion} connected={connected} email={email} sid={sid} fieldHandle={fieldHandle} openX={openX} endWatch={endWatch} watching={!!fieldHandle && sameHandle(watched, fieldHandle)} refresh={refresh} cfg={cfg} isBusy={isBusy} connect={connect} disconnect={disconnect}
              exportCsv={exportCsv} exportJson={exportJson} feed={feed} theme={theme}
            />
            {/* a newer script: a message under 👀 that stays until it is installed (ui/ScriptUpdateBubble.tsx) */}
            <ScriptUpdateBubble installed={userscript || null} served={APP_VERSION} />
          </div>

          {/* log console, slides open */}
          <LogConsole showLog={showLog} log={log} setLog={setLog} runStatus={runStatus} outboxCount={outboxCount} canStore={canStore} handle={handle} fromSheet={fromSheet} posts={posts} lastRun={lastRun} />
        </div>
      </div>

      <div ref={watchScrollFade} className="flex-1 min-h-0 flex flex-col px-4 overflow-y-auto themed-scroll">
        {/* settings slide open at the top of the scrolling area, right under the toolbar */}
        {/* the full reset signs out with no state change: a re-render would save the config again before the reload */}
        <SlidePanel id="settings-wrap" open={showSettings} title={`⚙️ ${t('Settings')}`} onClose={closeSettings} tools={<SettingsResets onDisconnect={() => session.current.disconnect()} />}>
          <div onKeyDown={onSettingsKey}>
            <SettingsPanel
              state={setup} expand={expandSetup} theme={theme} cfg={cfg} setCfg={setCfg} connected={connected} email={email || cfg.lastAccountEmail} busy={isBusy} sheetTitle={sheetTitle}
              handle={handle} fieldHandle={fieldHandle} script={userscript} notifyOn={notifyOn} canExport={feed.length > 0}
              onConnect={() => { void connect(true); }} onDisconnect={disconnect} onCreate={() => { void createSheet(); }} onList={() => { void listSheet(); }} onWatch={openX}
              onImport={() => fileInput.current?.click()} onExportCsv={exportCsv} onExportJson={exportJson}
            />
          </div>
        </SlidePanel>
        <input ref={fileInput} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void importJson(f); e.target.value = ''; }} />

        {error && (
          <div className="card status-bad mb-4 px-3 py-2 text-sm flex justify-between gap-2 animate-fade-in">
            <span className="break-words">{error}</span>
            <button className="font-bold" onClick={() => setError('')} aria-label={t('Dismiss')}>×</button>
          </div>
        )}
        {settled && !scriptVersion && !stamp && (
          <div className="card status-warn mb-4 px-3 py-2 text-sm animate-fade-in" data-hint="no-script">
            <b>{t('The userscript is not running on this page')}</b> <Rich text={t('(first dot red), so posts collected on x.com cannot reach the sheet. Check: click the Tampermonkey icon in the Chrome toolbar while on this page; it must list "X -> Google Sheets sync" as running here. If it does not: chrome://extensions, Tampermonkey, Details, Site access, add {origin} next to x.com; then install {file} if not yet, and reload this page. The dot turns green when it works.')} nodes={{ origin: <code className="px-1">https://daggerok.github.io/*</code>, file: <a className="underline" href={USERSCRIPT_URL}>x-sync.user.js</a> }} />
          </div>
        )}
        {settled && !scriptVersion && stamp && (
          <div className="card status-bad mb-4 px-3 py-2 text-sm animate-fade-in" data-hint="bridge">
            <b>{t('The userscript v{version} runs on this page but its messages do not arrive', { version: stamp })}</b> {t('(first dot red). Reload the page once; if it stays red, open the browser console (F12, Console) on this page and send its lines to the repo issues.')}
          </div>
        )}

        {/* inbox from the userscript */}
        {outboxCount > 0 && !canStore && (
          <section className="card mb-4 px-3 py-2 text-sm flex flex-wrap items-center justify-between gap-2 animate-fade-in">
            <div>📥 {t('{n} captured posts waiting: connect Google and set the spreadsheet to store them', { n: outboxCount })}</div>
            <button className="btn sm primary" onClick={() => { void connect(true); }}>{t('Connect Google')}</button>
          </section>
        )}

        {/* feed of the current account */}
        <Feed
          feed={feed} posts={posts} reading={readingCopy} busy={busy} shown={shown} table={table} setTable={setTable} scale={scale} scaleSlider={scaleSlider} setScaleSlider={setScaleSlider}
          visible={visible} handle={handle} sentinel={sentinel} sentinelAt={sentinelAt} setLightbox={setLightbox} toggleHidden={toggleHidden}
        />
      </div>

      {lightbox && <Lightbox items={lightbox.items} index={lightbox.index} onIndex={(i) => setLightbox((l) => (l ? { ...l, index: i } : l))} onClose={() => setLightbox(null)} />}
      <footer className="flex h-4 shrink-0 items-center justify-center px-4 text-[10px] leading-none text-slate-500 dark:text-slate-400">
        <a className="transition-colors hover:text-slate-600 dark:hover:text-slate-200" href={REPO_URL} target="_blank" rel="noreferrer">daggerok &copy; {new Date().getFullYear()}</a>
      </footer>
    </div>
  );
}
