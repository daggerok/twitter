/// <reference lib="esnext" />
// =========================================================================
// The run: scroll the profile timeline gently until a stop condition, feeding every captured post to
// the sink. The interceptor (installed at document-start by main.ts) calls `onTimeline` for each
// GraphQL response; when none arrived for 10 s the DOM fallback reads the rendered cards instead.
// Stop reasons: stopped (the Stop button), caught_up (incremental: an id <= the newest stored one),
// end_of_timeline (idleScrolls scrolls without a new post), max_posts and max_minutes (only when set, off by
// default: the owner wants a run to go on until the timeline ends or Stop is pressed), rate_limited
// (no longer produced: on HTTP 429 or the "Something went wrong" card the run waits and clicks Retry until posts return), left_profile (another account or another profile tab opened),
// connection_lost (the browser went offline or a request of the timeline got no answer, and no posts came after waiting
// for the connection: never called the end of the timeline, so the next read goes down again).
// =========================================================================
import { compareIds, handleFromPath, sameHandle, tabOfPath, type Post } from '../../shared/post';
import { scanDom } from './dom-fallback';
import type { RunMode, StopReason } from './gm';
import type { Settings } from './settings';
import type { Sink } from './sink';

export type RunOptions = {
  handle: string;
  mode: RunMode;
  newestId: string;        // incremental: stop at this id; '' means full
  settings: Settings;
  sink: Sink;
  onProgress: (seen: number, fresh: number, note: string) => void;
  isStopped: () => boolean;
};

export type RunResult = { stop: StopReason; source: 'graphql' | 'dom' | 'mixed' | 'none'; sawFromApi: number; sawFromDom: number };

const rand = (min: number, max: number): number => min + Math.random() * (max - min);
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Pause while the tab is hidden; resolves at once when it is visible. */
async function whileVisible(): Promise<void> {
  while (document.visibilityState === 'hidden') await sleep(500);
}

// X renders the "Something went wrong" card in the viewer's language (the owner's UI is Russian: "Что-то пошло не так",
// "Повторить попытку"), so the Retry button is found by its known labels and, failing that, by its place: a short
// button with an icon in the primary column after the last post card, outside every article.
const RETRY_WAIT_MIN = [1, 2, 5, 10, 15];
const LOST_ROUNDS = 3; // times the end of the timeline is tried again after a lost connection
/** The label of X's Retry button in the languages it is known in (the owner's X is Russian: "Повторить попытку"). */
export const isRetryLabel = (text: string): boolean => RETRY_LABELS.test(text.trim());
const RETRY_LABELS = /^(retry|try again|повторить попытку|повторить|reintentar|réessayer|erneut versuchen|riprova|tentar novamente|opnieuw proberen|spróbuj ponownie|yeniden dene|försök igen|prøv igen|再試行|重试|다시 시도)$/i;

function retryButton(): HTMLElement | null {
  // the timeline column: a test id until Nov 2026, the page's main part since; the script's own badge is never looked at
  const column = document.querySelector<HTMLElement>('[data-testid="primaryColumn"]') || document.querySelector<HTMLElement>('main') || document.body;
  // X draws its buttons as native <button> since Nov 2026 (before: div[role=button]); the owner's 30 Nov run did not see
  // the Retry card with only the old spelling, called the timeline ended and left the rest of Reposts unread
  const buttons = Array.from(column.querySelectorAll<HTMLElement>('button, [role="button"]')).filter((b) => !b.closest('article') && !b.closest('#xsync-badge'));
  const byLabel = buttons.find((b) => isRetryLabel(b.textContent || ''));
  if (byLabel) return byLabel;
  const articles = column.querySelectorAll('article');
  const last = articles[articles.length - 1];
  if (!last) return null;
  return buttons.find((b) => {
    const text = (b.textContent || '').trim();
    return text.length > 0 && text.length <= 40 && !!b.querySelector('svg') && !b.querySelector('a[href]')
      && (last.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
  }) || null;
}

const errorCardShown = (): boolean => retryButton() !== null;

/** One profile tab of one account, the unit a run works on: `demo_user/replies`. '' for a page that is no profile. */
export const pageKey = (pathname: string): string => {
  const h = handleFromPath(pathname);
  return h ? `${h.toLowerCase()}/${tabOfPath(pathname)}` : '';
};

export class TimelineFeed {
  private queue: { page: string; posts: Post[] }[] = [];
  private rateLimited = false;
  /** The connection broke and no posts came since: what looks like the end of the timeline may not be it. */
  lost = false;
  lastApiAt = 0;
  apiPayloads = 0;

  /** `page`: the profile tab on screen when the answer came (`pageKey`), so a run never starts from another tab's posts. */
  onTimeline(posts: Post[], page = ''): void {
    this.queue.push({ page, posts });
    this.lastApiAt = Date.now();
    this.lost = false;
    this.apiPayloads += 1;
  }

  /** Before a run: forget what arrived for other pages (X keeps a visited tab in memory and asks nothing when it is shown again). */
  keepOnly(page: string): void {
    this.queue = this.queue.filter((q) => q.page === page);
  }

  /** `status` 0: the request got no answer at all (network error). */
  onStatus(status: number): void {
    if (status === 429) this.rateLimited = true;
    if (status === 0) this.onOffline();
  }

  onOffline(): void {
    this.lost = true;
  }

  /** Posts that arrived and no run has taken yet. */
  get waiting(): number { return this.queue.reduce((n, q) => n + q.posts.length, 0); }

  take(): Post[] {
    const q = this.queue;
    this.queue = [];
    return q.flatMap((x) => x.posts);
  }

  takeRateLimited(): boolean {
    const r = this.rateLimited;
    this.rateLimited = false;
    return r;
  }
}

export async function runSync(o: RunOptions, feed: TimelineFeed): Promise<RunResult> {
  const { settings: s, sink } = o;
  const startedAt = Date.now();
  let scrolls = 0;
  let idle = 0;
  let sawFromApi = 0;
  let sawFromDom = 0;
  let retries = 0;          // consecutive Retry clicks, reset when posts arrive
  let lostRounds = 0;       // ends of the timeline not believed because of the connection, reset when posts arrive
  const seenIds = new Set<string>();
  const startTab = tabOfPath(location.pathname); // Posts, Replies or Reposts: since Nov 2026 each is its own timeline
  const result = (stop: StopReason): RunResult => ({
    stop,
    source: sawFromApi && sawFromDom ? 'mixed' : sawFromApi ? 'graphql' : sawFromDom ? 'dom' : 'none',
    sawFromApi,
    sawFromDom,
  });

  // the first payload of a profile was answered before the run started: read the cards already on screen
  const firstDom = scanDom();
  const initial = feed.take();
  const ingest = (captured: Post[], fromApi: boolean): StopReason | null => {
    const posts = captured.filter((p) => sameHandle(p.handle, o.handle)); // never another author (a post page opened mid-run)
    if (!posts.length) return null;
    if (fromApi) sawFromApi += posts.length; else sawFromDom += posts.length;
    const fresh = sink.add(posts);
    posts.forEach((p) => seenIds.add(p.id));
    o.onProgress(sink.posts.size, fresh, fromApi ? '' : 'DOM fallback (fewer fields)');
    if (o.mode === 'incremental' && o.newestId) {
      // not a pinned post, not an older post of a conversation, not a repost read from a card (it carries the original's id)
      const old = posts.find((p) => !p.is_pinned && !p.context && !(p.source === 'dom' && p.type === 'repost') && compareIds(p.id, o.newestId) <= 0);
      if (old) return 'caught_up';
    }
    if (s.maxPosts > 0 && sink.posts.size >= s.maxPosts) return 'max_posts';
    return fresh > 0 ? null : null;
  };
  let stop = ingest(initial.length ? initial : firstDom, initial.length > 0);
  if (stop) return result(stop);

  while (true) {
    if (o.isStopped()) return result('stopped');
    // another account, or another tab of the same profile (its timeline and frontier differ): the run ends, the next ＋ starts clean
    if (!sameHandle(handleFromPath(location.pathname) || '', o.handle) || tabOfPath(location.pathname) !== startTab) return result('left_profile');
    if (s.maxMinutes > 0 && Date.now() - startedAt > s.maxMinutes * 60_000) return result('max_minutes');
    await whileVisible();

    const before = sink.posts.size;
    window.scrollBy(0, window.innerHeight * rand(0.8, 1.3));
    scrolls += 1;
    await sleep(rand(s.delayMinMs, s.delayMaxMs));

    if (feed.takeRateLimited() || errorCardShown()) {
      // deep in a long timeline X answers with HTTP 429 or the error card: the run never gives up on it (the
      // owner: keep clicking Retry until the posts come back or Stop is pressed); the wait grows 1, 2, 5, 10,
      // then 15 minutes between clicks, so a 15-minute rate-limit window passes with a couple of requests
      const minutes = RETRY_WAIT_MIN[Math.min(retries, RETRY_WAIT_MIN.length - 1)];
      retries += 1;
      o.onProgress(sink.posts.size, 0, `rate limited: waiting ${minutes} min, then Retry (attempt ${retries})`);
      const until = Date.now() + minutes * 60_000;
      while (Date.now() < until) {
        await sleep(1000);
        if (o.isStopped()) return result('stopped');
      }
      const btn = retryButton();
      if (btn) btn.click();
      await sleep(rand(s.delayMinMs, s.delayMaxMs));
    }
    const fromApi = feed.take();
    stop = ingest(fromApi, true);
    if (stop) return result(stop);
    const apiSilent = Date.now() - feed.lastApiAt > 10_000;
    if (!fromApi.length && apiSilent) {
      const dom = scanDom().filter((p) => !seenIds.has(p.id));
      stop = ingest(dom, false);
      if (stop) return result(stop);
    }

    if (sink.posts.size > before) { retries = 0; lostRounds = 0; }
    // with no interceptor (cards only) a new card is the one sign that the connection is back
    if (sink.posts.size > before && !feed.apiPayloads && navigator.onLine !== false) feed.lost = false;
    idle = sink.posts.size > before ? 0 : idle + 1;
    if (idle >= s.idleScrolls) {
      // the next page of a real timeline can take X a while (and a "Retry" card): before calling it the end,
      // three times scroll to the very bottom and wait 10 s for more; the owner's 2.3.7 run stopped at 495 posts
      let grew = false;
      for (let i = 0; i < 3 && !grew; i += 1) {
        o.onProgress(sink.posts.size, 0, `end of the timeline? waiting for more (${i + 1}/3)`);
        // the nudge that opening DevTools gives X by accident: a screen up, back to the bottom, a resize event -
        // the virtual list re-renders and asks for the next page again
        window.scrollBy(0, -window.innerHeight);
        await sleep(1000);
        window.scrollTo(0, document.body.scrollHeight);
        window.dispatchEvent(new Event('resize'));
        await sleep(10_000);
        if (o.isStopped()) return result('stopped');
        const btn = retryButton();
        if (btn) { btn.click(); await sleep(4000); }
        const late = feed.take();
        stop = ingest(late, true);
        if (stop) return result(stop);
        if (!late.length) {
          const dom = scanDom().filter((p) => !seenIds.has(p.id));
          stop = ingest(dom, false);
          if (stop) return result(stop);
        }
        grew = sink.posts.size > before;
      }
      // X's error card is on screen: this is a rate limit, not the end. Back to the loop, whose first check waits and
      // clicks Retry with a growing pause until posts come back or 🛑 is pressed
      if (!grew && errorCardShown()) { idle = 0; continue; }
      // X shows no card for a lost connection either: wait for it, then try again before giving up
      if (!grew && (feed.lost || navigator.onLine === false)) {
        while (navigator.onLine === false) {
          o.onProgress(sink.posts.size, 0, 'no connection: waiting for it');
          await sleep(1000);
          if (o.isStopped()) return result('stopped');
        }
        if (lostRounds >= LOST_ROUNDS) return result('connection_lost');
        lostRounds += 1;
        o.onProgress(sink.posts.size, 0, `connection was lost: trying again (${lostRounds}/${LOST_ROUNDS})`);
        idle = 0;
        continue;
      }
      if (!grew) return result('end_of_timeline');
      lostRounds = 0;
      idle = 0;
    }
    if (scrolls % s.restEvery === 0) {
      o.onProgress(sink.posts.size, 0, 'resting');
      await sleep(rand(s.restMinSec, s.restMaxSec) * 1000);
    }
  }
}
