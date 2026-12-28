# The server

How the Worker (`worker/`) serves pages, keeps data and signs people in. Multiplayer rooms: [rooms.md](rooms.md).

## Routing

Any address that isn't a built file, like `/think-twice`, goes to the Worker, which serves the app's `index.html` (`servePage`), and the app shows the right page. It also lists the page's own code (from `page-files.json`, made by the build) and the API answers it asks for first, so the browser downloads them alongside the main code instead of a round or two after it (`worker/page-preloads.ts`; a new page or a change to what one asks for first goes there too). Safari doesn't get the API answers: it can't use them, and would ask twice. A missing file under `/assets/` gets a 404 instead, which browsers don't keep: built files are kept for a year, so a page there in its place would break the site for that browser. A page whose code gets that 404 (just after a deploy, before it has reached everywhere) reloads once, then shows "Updating…" and tries three more times (`src/lib/lazyPage.tsx`, `src/pages/Updating.tsx`); only then is it reported as a crash. `/api/*` and the pages listed in `run_worker_first` reach the Worker first (for link previews).

## Link previews

When a link to the site is shared (iMessage, WhatsApp, Slack, Discord…), the card comes from tags in the page's HTML: these apps don't run the site's JavaScript. `index.html` has the whole site's preview, and for the app's pages the Worker swaps in each page's own (`worker/previews.ts`, which is why `run_worker_first` in `wrangler.toml` includes the pages):

- `/` and each game's page: its title, tagline and image.
- A room invite (`/slice?room=KQTR`): "Join my Slice game", with the room code.
- A game's results (`/slice/results/…`): who won and with how many points, read from the database.

The images are in `public/og/` (1200×630). Apps cache previews, so a link shared before a change can keep its old card.

## Limits and security headers

Limits per visitor are in `wrangler.toml` (`[[ratelimits]]`) and checked with `overLimit` (`worker/http.ts`), which counts an IPv6 visitor by their /64. The app's pages go out with `PAGE_SECURITY_HEADERS` (same file): only the site's own scripts run, and no other site can frame a page. Anything loaded from a new place (an image host, a script) has to be added to its content security policy, or browsers block it.

## The database

The site uses a Cloudflare D1 database (SQLite) named `games-db`, connected to the Worker as `env.DB` (see `[[d1_databases]]` in `wrangler.toml`). It holds:

- `users` and `sessions`: a browser gets a guest user and a session cookie (`yak_session`) before its first save (`POST /api/me`, which the app sends through `ensureSession()` before joining a room, starting a Daily, voting or saving a Her name list). Just looking around makes no one: `GET /api/me` answers `null` without a session. `last_seen_at` is written at most once a day. The cookie holds a random token; only its SHA-256 hash is stored. The nightly run deletes sessions that have run out. Signing in with Google adds `google_sub`, `email` and `account_name` to the user (see [Signing in](#signing-in-with-google)).
- `games` and `game_players`: one row per finished game of any kind, and who played it. Shared by every game. A game played alone in a room isn't saved (Dailies are).
- `ballpark_questions` and `ballpark_guesses`: Ballpark's details for each game, saved by the room when the host finishes the game, in one transaction.
- `think_twice_progress`: not used yet.
- `grade_counts`: how many Think Twice answers were graded each day ([think-twice.md](think-twice.md)). Also which issues the site has opened for Claude, under names like `crash:1a2b3c4d5e6f`, with the day as a number (`worker/claude-issue.ts`).
- `daily`, `daily_plays`, `daily_counts` and `daily_bot_counts` (made-up players' scores): every game's dailies (a `game` column says whose; see [dailies.md](dailies.md)).
- `her_name_named`: every woman each player has named in Her name's Name them all, once each (by Wikidata number). No row id, so each row is stored once.
- `friendships` and `playing`: friends, friend requests, and which room each player is in ([friends.md](friends.md)).
- `category_votes`: likes and dislikes on Slice categories. Players can rate a category (optional) while it's being played or after it's revealed, once per category ever: the primary key (user, game, category) stops a second vote, so the first one stands. `GET /api/me/votes?type=slice` returns yours; `POST /api/votes` casts one.

To see how each category is rated:

```sh
npx wrangler d1 execute DB --remote --command "SELECT category_id, SUM(vote = 1) AS likes, SUM(vote = -1) AS dislikes FROM category_votes WHERE game_type = 'slice' GROUP BY category_id ORDER BY likes - dislikes"
```

Pages: `/ballpark/history` lists your games, and `/ballpark/results/<id>` shows one game question by question (anyone with the link can see it). Slice has the same pair: `/slice/history` and `/slice/results/<id>`, category by category. `GET /api/games/:id` answers for either kind of game, with a `gameType` field, and each results page only shows its own kind.

**Copies near players:** the database lives in the eastern US, and read replication keeps read-only copies around the world, so players far away (like in Asia) get faster reads. It's turned on in the Cloudflare dashboard (D1 → `games-db` → Settings → Read replication). Each request's queries run in a D1 session (`worker/db.ts`) that starts from the newest database state the browser has seen, kept in a `yak_db` cookie, so a copy that's behind it is never used and you always see your own saves. Rooms save games themselves, so they send that bookmark over the WebSocket after saving (a `saved` message), and the page stores it in the same cookie. Writes nobody waits on (like `last_seen_at`) happen after the response is sent.

**Kept in memory:** each Worker instance keeps a few reads for a while (`worker/memo.ts`), since nearly every request needs them and they rarely change: each day's puzzle (an hour; picked once and never changed), who a session is (a minute; `GET /api/me` and signing in always read it fresh), saved games for results pages and link previews (a minute, since signing in moves a guest's games to their account), and the Woman of the day (10 minutes, since the nightly run may rewrite a summary). Worker tests start each test with them empty (`worker/test/setup.ts`); a test that changes the database partway through calls `forgetMemos()`.

**Changing the tables:** never edit a migration that has already run. Add a new numbered file in `migrations/` (or run `npx wrangler d1 migrations create DB <name>`), then:

```sh
npm run db:migrate:local    # your local copy, used by npm run dev:worker
npm run db:migrate:remote   # the live database (run this before pushing code that needs the change)
```

To look inside: `npx wrangler d1 execute DB --local --command "SELECT * FROM games"` (or `--remote`), or open the SQLite file under `.wrangler/state/v3/d1/` with any SQLite viewer.

## Signing in with Google

Everyone starts as a guest. Signing in (top-right of the home page, from the first visit) lets your games follow you to other devices and browsers. It isn't offered on a TV's own browser (spotted by its user agent, `src/lib/tvBrowser.ts`): a TV only shows rooms. It's Google's sign-in flow with PKCE, in `worker/auth.ts`:

- `GET /api/auth/google?return=/page` sends the browser to Google, with a one-time `state` and PKCE verifier kept in a short-lived cookie (`yak_signin`).
- `GET /api/auth/google/callback` checks `state`, trades the code for Google's ID token (server to server, with `GOOGLE_CLIENT_SECRET`), checks it's for this app and current, then goes back to the page (or adds `?signin=failed`).
- The first sign-in turns this browser's guest into the account, keeping its games. Signing in on another browser moves that browser's guest games into the account (the guest is marked `merged_into`, like before).
- `POST /api/auth/signout` ends the session; the browser becomes a fresh guest, and the games stay with the account.
- `POST /api/auth/delete` (Delete account, in the account menu) deletes the Google details, sessions, Daily games, scores, votes and lists. Games with friends stay for the friends, under the name typed in the room, so the user row stays too, emptied.

`GOOGLE_CLIENT_ID` is in `wrangler.toml`. The secret is a Cloudflare Secret, plus `.dev.vars` locally. Without them, sign-in answers 503. The OAuth client is in Google Cloud Console (APIs & Services → Credentials), with `https://yakpack.fun/api/auth/google/callback` and `http://localhost:8787/api/auth/google/callback` as redirect URIs. `/privacy` says what's kept.

## Errors

The Worker's errors are kept for a week in Cloudflare's logs (`[observability]` in `wrangler.toml`; the Worker's Observability tab). So are crashes in players' browsers: `src/lib/errors.ts` sends each to `POST /api/errors`, which logs the message, the stack, the page (without ids), the build and the browser. No cookie goes with it, so it isn't linked to a player. `/privacy` says so: keep it true if you change what's sent. Never log what a player typed.

`node scripts/errors.mjs` lists the last day's errors, the most frequent first (`--hours 168` for the week). It needs a Cloudflare API token that can only read logs: My Profile → API Tokens → Create Custom Token, with the one permission Account → Workers Observability → Read. Put it, and the account's ID, in `.env.logs` (never committed):

```
LOGS_TOKEN=…
LOGS_ACCOUNT=…
```

**A new kind of crash** also starts Claude on it, within minutes: the Worker opens a GitHub issue ([Crash to fix](automation.md#crash-to-fix)). Its kind is the message without numbers, long ids and built files' names, plus the game. Each kind gets one issue, ever, and only if it's from the live build, with at most 20 a day for the whole site (`MAX_CRASHES_A_DAY`). The rest wait for the nightly run. The issue is public and anyone can send a made-up crash, so it never has the message, the stack or the address: only the game and an id, a hash of the kind. `node scripts/errors.mjs --crash <id>` shows the report behind it.

This needs a Cloudflare secret, `GITHUB_ISSUES_TOKEN`: a GitHub fine-grained token for this repository alone, with Issues → Read and write and nothing else. Without it, or if GitHub fails, crashes are only logged. Keep it out of `.dev.vars`, or your local copy could open real issues.

## The old address

The games used to live at zachmiller.dev/games/…. zachmiller.dev is now its own small site ([zachmillerdev/personal-website](https://github.com/zachmillerdev/personal-website)), which redirects those addresses for good (301) to the same page here (zachmiller.dev/games/ballpark?room=KQTR → yakpack.fun/ballpark?room=KQTR), so old links and bookmarks keep working. The app also sends any `/games/…` address it's opened at to the new one. Accounts didn't move: browsers are signed in per domain, so everyone started as a new guest on yakpack.fun.
