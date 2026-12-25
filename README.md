# X Feed Sheets (daggerok/twitter)

Follow X (Twitter) accounts into your own Google Sheet and read them in a viewer on GitHub Pages. A Tampermonkey userscript collects the posts of a profile while it scrolls in your logged-in browser; the viewer stores them in Google Sheets (one tab per account) and shows them with filters, search and export. No X API, no server, no secrets in code, $0

Live: https://daggerok.github.io/twitter/

Userscript: https://daggerok.github.io/twitter/x-sync.user.js

The first version (a DOM scraper with copy and paste into a dashboard) is kept on the branch `backup/v1-2026-08-16` and the tag `v1-backup`

## Update a profile

1. Type the profile link or @handle in the viewer's field and press 👀 once: the profile opens on x.com in one tab (pressed again, the same tab), its badge reads the new posts into your sheet and keeps watching
2. Later press ↻ in the viewer: it reloads the posts from the sheet and asks that x.com tab to read the new ones (at most once in 10 minutes per profile; the Debug Console says when the next read is possible, or that no x.com tab shows the profile and 👀 opens one). Or leave Watch on in the badge: it rereads the profile every N minutes by itself
3. To read a profile again from the top, delete its tab `X-<handle>` in the spreadsheet (or use the Tampermonkey menu command "read everything again") and press 👀

## How it works, in plain words

x.com lets nobody read a timeline from outside: the posts exist only in your own logged-in browser. Tampermonkey is a Chrome extension that runs small programs, userscripts, one `.user.js` file each, on the sites you allow it. Our file `x-sync.user.js` is such a program: on x.com it scrolls a profile and remembers the posts; on the viewer page the same file hands them to the viewer, which writes them to your Google Sheet. So Tampermonkey needs access to two sites, `x.com` and `daggerok.github.io`; with x.com only, the install link shows raw code instead of the install page and the posts never reach the sheet. The Google Sheet is just the storage: the viewer writes to it from the browser after you press Connect Google, no keys or passwords anywhere

## How it works, in detail

```
x.com (logged in)                            daggerok.github.io/twitter (viewer)              Google
+--------------------------------+          +------------------------------------+           +--------------+
| userscript x-sync.user.js      | GM store | the same userscript: bridge        | Sheets    | your         |
| page-injected fetch/XHR hook   | <------- | token, spreadsheet id (DOM attr)   | API v4    | spreadsheet  |
| GraphQL parser -> posts        | -------> | status, runs, outbox (fallback)    | --------> | X-<handle>   |
| auto-scroll + badge            |          | viewer: shows the tab, hides posts | GIS OAuth | tabs         |
| writes the tab, 50 posts a time| -----------------------------------------------------------> |              |
+--------------------------------+          +------------------------------------+           +--------------+
```

- A static site cannot read x.com (same origin policy, X blocks frames), so collection runs in a Tampermonkey userscript on x.com. At `document-start` it injects a small hook into the page itself (`GM_addElement`, which Tampermonkey lets through x.com's CSP) that wraps the page's `fetch` and `XMLHttpRequest` and posts every GraphQL timeline response back as a window message: since November 2026 X calls `api.x.com/graphql/<id>/UserOriginalsTimeline`, `UserRepliesTimeline`, `UserRepostsTimeline` (before: `x.com/i/api/graphql/<id>/UserTweets` and friends), the parser reads both payload spellings and matches the operation name only, never a query id. The first page of a freshly loaded profile comes rendered by the server with no request: X writes the same GraphQL answer into the page's HTML, so at the start of a run the script asks X for the page once more and reads the answer out of it (`userscript/src/ssr.ts`), exact like an intercepted one; switching the profile tab inside X (Posts, Replies, Reposts) fetches it as a request, and a run starts only from answers that came for the tab it runs on. When no response was seen for 10 s it falls back to the rendered post cards (fewer fields: the date comes from the post id, the text from the card; the badge and the viewer say `source: dom`). Every capture knows how it was read. A GraphQL answer is the truth: it replaces the stored kind and counts (a row the card reader once stored as `reply` with rounded views becomes the `post` it is), only an empty text, a 0 count or no media keep the stored value. A card read from the screen only fills what a row lacks, it never changes a filled field. Reposts have their own profile tab now (`/<handle>/reposts`). Since X splits Posts, Replies and Reposts into separate tabs, a read (⬇ in the badge, the one Read button) stops at the newest stored post of the tab it runs on, and reads everything when the sheet has no rows of that tab (a new or deleted `X-<handle>` tab: the script reads the tab's rows at the start of a run, so the sheet decides, never the script's own memory; "read everything again" is a Tampermonkey menu command). It (the viewer sends one id per tab, counted over rows that have text or media and placed below the oldest empty row of a post made in the last 30 days, so a run goes past rows a previous run filled until every hole under them is rewritten); One read walks the profile tabs by itself: the tab on screen first, then the others (Posts, Replies, Reposts; ⚙ in the badge picks which, all three by default). When a tab is read to its frontier or its end the badge says `next: Replies in N s`, the script opens that tab and goes on; 🛑, a limit or an error end the whole read, and switching the tab by hand during a run ends it too (`left profile`). The notification comes once, after the last tab, with the sums. A run that was stopped, left its tab, failed or lost its browser tab is finished by the next ⬇: from its first scroll the script remembers the id it is heading for (or that it reads the whole tab), so the posts between the ones it stored and the older ones are not lost. A timeline that ends before that id (a lost connection looks like the end) keeps it too; if X no longer shows posts that old, every read goes to the end until "read everything again" finishes. A tab the sheet has no rows of yet is read to its end, and an older post X shows above a newer one of the same conversation never ends a run. The 🐞 button downloads what the hook saw
- ↻ in the viewer asks the x.com tab to read (`shared/command.ts`): the viewer posts the ask to the script on its page, which stores a command `{ at, handle, kind: 'read' }` in Tampermonkey storage when the last read taken for that profile is 10 minutes old or more, and answers accepted or the minutes to wait. An x.com tab that shows the profile (any profile tab, no run going) takes a command at most 2 minutes old and starts a normal read, the one ⬇ in the badge starts; tabs of other profiles ignore it. Never on load or Enter, only ↻. 👀 opens `https://x.com/<handle>#xsync=watch` in one named window: on x.com that is 👀 of the badge (Watch on and a read now); `#xsync=incremental` and `#xsync=full` of older links still work
- The userscript also runs on the viewer origin, and Tampermonkey storage is shared between both pages of one script. The viewer puts its Google token, its expiry and the spreadsheet id into a DOM attribute of its page; the script keeps them in that storage, so on x.com the script writes the account's tab itself, 50 posts a time (new rows appended, known rows rewritten with fresh counts; the badge shows `N in the sheet`). Without a fresh token the posts wait in the storage and the viewer stores them when opened. After each batch it wrote, the script leaves a mark, and an open viewer rereads the tab it shows (at most once a minute while a run writes, once more after the last batch; the debug console says `the sheet was updated from x.com`). Status and run records travel the same way, by `postMessage` on the viewer page
- Storage is the daggerok/youtube way: Google Identity Services in the browser, only the public OAuth Client ID and the spreadsheet id in localStorage, the Google sign-in kept until its token expires (about an hour: the token and its expiry in localStorage, so a reload needs no Google window; after that a silent renewal with the last account as the hint, one retry on a 401; Disconnect removes it), the Sheets API called directly. One tab `X-<handle>` per account (the handle's case as X shows it, looked up case-insensitively), header row frozen, one row per post. The viewer's full writes overwrite rows 2..n+1 in one PUT and then clear only the rows that exist past the end
- Without the userscript on the viewer's browser (another machine), the badge on x.com has a {} button (JSON) and the viewer an Import JSON button

## Getting started, for a human who has never heard of userscripts

1. **What you install.** Tampermonkey is a Chrome extension (a small add-on inside Chrome). A userscript is a file it runs on the sites you allow. This project's file, `x-sync.user.js`, makes the little "𝕏 sync" box appear on x.com profiles and talks to the viewer page. That is all it does
2. **Where your data lives.** In a Google Sheet in your own Google Drive, one tab per X account, named `X-<handle>`. The viewer page on GitHub Pages only shows it; nothing is stored on any server of ours
3. **The three places you will use:** the x.com profile page (with the "𝕏 sync" box in the corner), the viewer https://daggerok.github.io/twitter/ , and the spreadsheet itself if you want to look at the raw rows

### Workflows

- **First time:** follow 🚀 Get started in the viewer (it opens by itself; the same steps are in Setup below), then type the profile link in the viewer's field and press 👀. The profile opens on x.com, the box scrolls the timeline until it ends (the sheet has none of it yet) and writes the rows into the sheet as it goes; the viewer rereads the tab by itself
- **Every day after:** press ↻ in the viewer while the x.com tab is open (or Watch): only the posts newer than the newest stored one are fetched, counts of the ones it passes are refreshed. X does not scroll a hidden tab: a read the x.com tab takes in the background waits (the badge says `paused (tab hidden)`) until you show that tab
- **The badge on x.com:** ⬇ Read (the new posts, or everything when the sheet has none of this profile tab), 👀 Watch, 🛑 Stop, 🔕 / 🔔 notifications, {} the last run as JSON, ⚙ settings, 🐞 diagnostics. There is no separate Full button: delete the tab `X-<handle>` in the spreadsheet (or use the Tampermonkey menu command) to read a profile from the top again
- **Watch:** press 👀 in the badge on x.com (a toggle: dim = off, bright yellow = on, press again to end it) and leave the tab open: the userscript reloads the profile every N minutes (10 by default, badge ⚙ "Watch: check every N minutes") and syncs the new posts; the badge shows "watching since … · next check in N min", the viewer reloads the tab after each check; Stop ends it (X does not push new posts into an open page, hence the reload) In the viewer a pulsing blue dot on 👀 says the profile in the field is being watched; pressing 👀 then ends the Watch (pressed while off, it opens the profile on x.com and starts it)
- **Notifications:** off by default. Press 🔕 in the badge on x.com (it becomes 🔔) or the bell in the viewer's ⚙️ Settings, both are the same switch. While it is on, each finished run and each failed write to the sheet gives one notification: a popup over the right end of the viewer's toolbar when the viewer is on screen (green for done, red for an error; a done one closes after 10 seconds, the pointer over it holds it, Esc, ✕ or a click elsewhere closes it), else a browser notification from Tampermonkey. A Watch check that found nothing new stays silent
- **Full resync down to the oldest post:** the Tampermonkey menu command "read everything again" on the x.com tab: every post it meets again is updated in place (counts, `last_seen_at`), new ones are added, your 🙈 marks stay. To start from a clean tab, delete the tab `X-<handle>` in the spreadsheet (right click the tab, Delete), then 👀. A run stops only when the timeline ends, X rate-limits it (wait an hour, press ⬇ in the badge, it continues where it is) or you press Stop. X shows roughly the last 3,200 posts of a profile, older ones are out of reach
- **A newer userscript:** when the script installed in the browser is older than the one this page serves, a message under 👀 says so; press Install in it and reload the page
- **Another account:** type its link in the field, 👀 (the same x.com tab moves to it). Each account has its own tab; the viewer shows the one in the field
- **Another computer or browser:** install Tampermonkey and the userscript there too (two minutes), connect Google in the viewer, and the same sheet is there. Without the userscript on that browser you can still read: the viewer shows what the sheet has
- **Something looks wrong:** the two dots in the toolbar: first green = userscript running here, second blue = Google connected. The dots button opens the Debug Console with the live sync line (`source: graphql` is the normal way, `source: dom` means the script is outdated or blocked: press 🐞 in the badge and send the file), the synced-tab line and the log

## Setup (once)

Prerequisites, when the ids are already in a local `google.json` (never committed, see .gitignore; the same file daggerok/youtube uses):

```bash
jq -r '."Google OAuth Web Client ID"' google.json | pbcopy        # Settings -> Google OAuth Client ID
jq -r '."Google Sheets Spreadsheet full URL"' google.json | pbcopy # Settings -> Spreadsheet link or ID
```

1. Google Cloud: at https://console.cloud.google.com/ create or pick a project, enable the Google Sheets API, set up the OAuth consent screen (External, your email under Test users) and create an OAuth 2.0 Client ID of type Web application with the authorized JavaScript origins `https://daggerok.github.io` (and `http://localhost:1234` for `bun run serve`). No redirect uri, no client secret
2. Open the viewer: ⚙️ Settings slide open with 🚀 Get started, which shows only the steps still open and ticks each one by itself. Paste the Client ID there, press Connect Google, then Create a spreadsheet (or paste the link of one you made)
3. Install Tampermonkey. Chrome 138+: open the extension details and turn on Allow User Scripts (or Developer mode at chrome://extensions). Site access must include both `https://x.com/*` and `https://daggerok.github.io/*` (the script runs on the viewer too, that is how the posts get from x.com to the sheet)
4. Open the userscript link above: a `.user.js` url is intercepted by Tampermonkey, which shows its install page with the script name, its grants and an Install button. Press Install (if the raw code opened instead: Tampermonkey icon, Dashboard, Utilities, Install from URL). Reload the viewer: the first dot on the toolbar turns green and the script step leaves Get started
5. Type a handle in the top field, press Enter, then 👀. The profile opens on x.com with `#xsync=watch`, the corner badge scrolls the timeline and shows posts seen, elapsed time and a Stop button, and the rows go into the sheet as it reads; the viewer rereads the tab by itself

Settings of a run (badge ⚙ or the Tampermonkey menu): max posts and max minutes (0 = no limit, the default: a run goes on until the timeline ends or you press Stop; when X answers with an error or the "Something went wrong" card the run waits 1, 2, 5, 10, then 15 minutes and clicks Retry itself until the posts come back), delay between scrolls (1.5 to 4 s), a rest every 20 scrolls (5 to 12 s), stop after 8 scrolls without new posts, the Watch interval, and which profile tabs one read walks (Posts, Replies, Reposts)

## Viewer

The shell is the daggerok/youtube one, one account at a time: the field holds the profile link or handle (Enter shows what the sheet already has for it) and the toolbar is 🚀 Get started (only while a setup step is open), ⚙️ Settings (slides open and closed), two status dots (green = userscript installed in this browser, blue = Google Sheets connected; the button opens the debug console), 👀 (the profile in the field on x.com, one tab reused, Watch on there), ☁️ Connect Google, 🔌 Disconnect, ↻ reload the tab from the sheet and ask the open x.com tab to read the new posts (at most once in 10 minutes per profile), 📥 CSV, 📥 JSON, ☀ / 🌙 theme (the icon is the theme in use; a click moves Light, then Dark, then Auto; an A on the icon means Auto: the page follows the light or dark setting of your system live, without a reload, and changes with it; the choice is kept for this app only); every button is always there, one that makes no sense right now (👀 with no handle in the field, connect while connected, reload without a spreadsheet) is dimmed, never hidden, so the toolbar never jumps (🚀 is the one that goes, once setup is done)

⚙️ Settings, the fidelity-accounts panel: 🚀 Get started on top while a step is open (Client ID, Connect Google, the spreadsheet, the script on this page, a first read; each step has its action and ticks itself, the panel goes once all five are done), then Google Sheets (the account with Connect or Disconnect, the spreadsheet link, the Client ID and spreadsheet fields, Attach / list tabs, Create new spreadsheet), Script and posts files (install, Import JSON, 📥 CSV and JSON), User preferences (theme, language, 🔔). Each section folds by its header and stays as you left it. Values are masked with dots, 👁 shows and 📋 copies them. Reset in the panel head puts the view back to its defaults; with Full ticked it also forgets the setup, the sign-in and the local copies of the posts, never the Google Sheet

- Another account: type its link or handle in the field and press 👀 (or Enter for the stored posts); every account keeps its own `X-<handle>` tab, the feed shows the one in the field
- Feed: the youtube table. Click a header to sort (▼ ▲), type in the filter box under it; the syntax is the youtube one, case-insensitive: `a*b` or `a&b` = a then b in order, `a|b` = either, spaces count, no quotes. Datetime filters the shown date. Type and Media are dropdowns with checkboxes instead of a box: Type lists `post` (the account wrote it), `reply` (an answer under someone else's post), `repost` (someone else's post shared as is), `quote` (someone else's post with the account's own words on top) and `pinned`, Media lists Photo, Video, GIF and Media (any); every entry has a `!` twin (must not have it), ticked kinds are OR-ed, `!` twins AND-ed, nothing ticked = every post. Post searches the text, author, handle and links, URL matches a part of the post link (`status/17`, `x.com/name`), Hidden takes `hidden` or `visible`. The Media column shows what a post carries (📷 ×2, 🎬, GIF, the red YouTube logo when a link is a YouTube video); a click on a badge opens the lightbox (a photo full size, an X video with controls, a gif looping, a YouTube video as the embedded player; ← → walk the items, Esc or a click outside closes), the mouse resting a second shows a small preview. The 🖼 dropdown in the Media header ticks what a post must have (Photo, Video, GIF, Media = any) or must not have (the `!` twins: !Photo, !Video, !GIF, !Media = text only); ticked kinds are OR-ed, the `!` ones AND-ed, a click elsewhere closes it. The table is text only: a post without text is dimmed and says what media it holds, resting the mouse a second on the media badge shows a floating preview. 🙈 on a row hides a post that is noise (dimmed, its row gets `hidden = TRUE`, a sync never resets it), 👁 brings it back; 📥 csv and 📥 json in the toolbar export the filtered rows
- Import JSON (⚙️ Settings, Script and posts files): the file the badge's {} button downloads on x.com. Without a Google connection the imported posts and the 🙈 marks wait in this browser and go to the sheet on the next connect
- English and Russian: the flag button in the toolbar, right before the theme button, switches the language (🇺🇸 English, 🇷🇺 русский), the choice is remembered in this browser and English is the first language
- Light, dark and Auto theme (Auto follows the system setting; before 2026-12-05 it was a clock from 19:00 to 07:00, a saved `auto` now reads as Auto), mobile layout; the config and the current account stay in localStorage (every access in try/catch), the copy of the posts and the imports that wait for Google in IndexedDB `twitter`, because localStorage is one small box shared by every app on daggerok.github.io (copies of older versions move there by themselves), the Google sign-in too until it expires (about an hour)

## Sheet columns

`id, handle, author_name, created_at, type, text, lang, url, in_reply_to_id, in_reply_to_handle, conversation_id, quoted_id, reposted_id, reposted_handle, media, links, likes, reposts, replies, quotes, bookmarks, views, is_pinned, first_seen_at, last_seen_at, hidden, in_reply_to_text`

Only the account's own posts are stored: a reply's `in_reply_to_text` holds what the other person wrote (taken from the conversation shown on `/with_replies`), the feed shows it as a quote above the account's answer and drops the leading @mentions of the answer, like X does. Posts by other people never enter the tab, whatever page x.com shows during a run.

Ids are written as text (`valueInputOption=RAW`) because they exceed the safe integer range; `media` and `links` are JSON arrays; a long post takes its `note_tweet` text; `t.co` links are expanded; a repost carries the original author and text; cells are cut at 50,000 characters with `…[truncated]`

## Development

```bash
bun install -E
bun test                 # parser (fixture of a UserTweets payload), sheet rows, filters, settings, header
bun run build            # viewer to dist/ and the userscript to dist/x-sync.user.js
bun run serve            # http://localhost:1234 (add it to the OAuth origins for a local test)
bun run userscript       # the userscript alone
```

Layout: `src/` the viewer (React 19, Parcel, Tailwind 4, no tsconfig): `src/main.tsx` mounts it, `src/app/` its state and pure rules (storage keys, config, cached posts, the stored view, the setup steps, the settings sections, reset), `src/ui/` its components (App, Toolbar, LogConsole, SettingsPanel with GetStarted, Feed, PostRow, Lightbox and the small ones), the Google, bridge, filter and theme modules next to them in `src/`; `userscript/src/` the Tampermonkey script bundled by `scripts/build-userscript.ts` with `Bun.build` (header in `userscript/header.ts`), `shared/post.ts` the record and sheet row layout both use

Manual end to end check: install the script, set the Client ID and spreadsheet, 👀 on a small account with the badge saying `source: graphql`, rows appear in the tab as it goes; ↻ in the viewer 10 minutes later, zero new rows and `last_seen_at` refreshed; the feed filters and exports them

## Known limits

- X exposes a limited depth of a profile timeline (often a few hundred to about 3,200 posts); older posts are out of reach
- X changes its internal API; when `UserTweets` stops being recognised the DOM fallback keeps ids, dates, text and media and the parser needs an update (fixture in `userscript/src/fixtures/`)
- Automated collection is against X's Terms of Service. Use it moderately on a few accounts you follow, with the slow default pacing, at your own risk
- Replies of other users under a post (`TweetDetail`), media files to Drive and runs without your browser open are out of scope

## License

MIT
