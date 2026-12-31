# Testing

Two kinds. The unit tests (Vitest, `npm test`, a few seconds) cover the rules, every category's and question's data, picking Daily days, and what every game's room does the same (joining, coming back, the host, the ready check, TVs, switching games). The end-to-end tests (`e2e/`, below) play every game in a real browser: screens, each game's own room from start to finish, and how the parts work together. Unit tests don't depend on timing or chance: random picks use a seeded generator, so a run always gives the same result. Each test file sits next to the file it tests. There are two sets (`test.projects` in `vite.config.ts`), run one with `npx vitest run --project app`:

- `app`: the game rules and data (`src/**/*.test.ts`), in Node.
- `worker`: the Worker (`worker/**/*.test.ts`), inside Cloudflare's Workers runtime (`@cloudflare/vitest-plugin`).

A data check is one test per rule, run over every category or question, and it fails with a list of everything that breaks the rule ("pixar-box-office: \"Toy Stry\" → null (should be Toy Story)"). Lists of examples are one test too, and a failure names the example.

GitHub Actions (`.github/workflows/test.yml`) runs the type check (`npm run typecheck`: the app, the Worker, the end-to-end tests and `scripts/`), lint, format check, unit tests and end-to-end tests on every pull request, and on `main`. `main` only takes pull requests that pass (see [automation.md](automation.md)).

The rules and data, in `src/`:

- Slice (`games/slice/`): `match.test.ts`, how typed guesses are matched; `categories.test.ts`, every category's data and what counts in it, from `categories.expectations.ts`. **Every new category needs an entry there**, or the tests fail ([slice.md](slice.md#tests)).
- Ballpark (`games/ballpark/`): `scoring.test.ts`, scoring and reading typed guesses ("1.5k", "$142m"); `questions.test.ts`, every fixed question's data (a sensible answer for its unit, the unit in the prompt, a source, typing the answer scores full marks); `generated.test.ts`, every generated kind builds valid questions; `pickers.test.ts`, the pick lists and their search; `daily.test.ts`, which questions a Daily can have.
- Her name (`games/her-name/`): `women.test.ts`, name matching on a small made-up list; `data.test.ts`, the real list (famous names that must match, names that mustn't, categories that must include or leave out someone, and be big enough). Run it after every rebuild. `categories.test.ts`, how a room picks its categories; `lib/reveal.test.ts`, the order its garden grows in.
- Dibs (`games/dibs/`): `solver.test.ts`, finding words in a grid; `settings.test.ts`, points; `data.test.ts`, the word list and theme words (the build checks every grid's rules itself).
- Offside (`games/offside/data.test.ts`): well-known players against their real numbers, the rounds and scoring.
- Betcha (`games/betcha/categories.test.ts`): checking answers and the schedule of face-offs.
- Hivemind (`games/hivemind/rules.test.ts`): which answers are the same, scoring, the host's rulings and the bets left; that the categories are all different. `lib/flight.test.ts`: the way the meadow's bee flies.
- Think Twice (`games/think-twice/puzzles.test.ts`): the home page's puzzle count.
- `lib/daily/daily.test.ts`: days in Chicago time, picking a day's items (no repeats, no group twice), Top % and the curve.
- Wildcard (`games/wildcard/data.test.ts`): the real animal list (the ways people type an animal, what mustn't count, tiers and suits). `lib/wake.test.ts`: waking the jungle.
- Slice's `middleCut.test.ts`: shortening long names.
- `scripts/pick-facts.test.mjs`: every fact gets a turn. `scripts/page-sizes.test.mjs`: what counts as grown.
- `lib/rooms/clock.test.ts`: the server's clock.
- `lib/errors.test.ts`: what a crash report says, and what isn't reported. `scripts/errors.test.mjs`: grouping errors from the logs, and finding one kind of crash.
- `worker/upcoming.test.ts`: the coming dailies, and which days it has. `scripts/upcoming.test.mjs`: loading them into a local copy. `scripts/week-problems.test.mjs`: finding what's wrong with a week of them.

- `games/list.test.ts`: the list of games against `wrangler.toml`, the routes, icons and files, so a new game can't be half added.

The automerge rules: `scripts/automerge/scope.test.mjs`, which pull requests can merge by themselves and which need Zach. `scripts/automerge/after-merge.test.mjs`: what happens once one has merged. `scripts/automerge/build-done.test.mjs`: waiting for a commit's deploy.

The Worker, in `worker/`, with a local D1 database with every migration applied (`test/setup.ts`). The Claude API key is a stand-in (`test-key`), so no test can call the real API.

- `auth.test.ts`: signing in with Google (a guest becomes the account, keeping its games; tampered sign-ins change nothing; safe return pages; signing out). E2e can't reach Google's page, so this stays here. `test/helpers.ts` makes guests for it.
- `rooms.test.ts`: every shared room rule, on every game, in the real Durable Object: joining, names and colours, coming back, who's the host, removing and leaving, TVs, switching to another game, and deleting an empty room. A new game with rooms is tested as soon as it's in `GAME_LIST`.
- `daily.test.ts`: picking days (numbering, no repeats within 21 days, Ballpark's kinds, the Daily pie's families).
- `daily-saves.test.ts`: saving a Dibs, Offside, Wildcard or Her name Daily: the points, what's turned away, and that a day counts once.
- `bots.test.ts`: the dailies' made-up players: their scores are like real ones, and they count as players.
- `page-preloads.test.ts`: what a page tells each browser to download early.
- `errors.test.ts`: what's logged when a page crashes, and what's turned away.
- `crash.test.ts`: starting Claude on a new kind of crash: once each, the daily limit, no GitHub token, GitHub failing, and nothing a visitor sent in the issue.
- `her-name-featured.test.ts`: the Woman of the day's category, her photo and Claude's check.
- `her-name-room.test.ts`: Her name with friends: what's hidden until the reveal, which answers are taken, and what's saved.

## End-to-end tests

`npm run e2e` runs the end-to-end tests (Playwright, in `e2e/`): a real browser plays the built site the way a player would, against the real Worker, with its Durable Objects and a database. Each test runs twice, at desktop width and on a phone (`projects` in `playwright.config.ts`). The first time, install the browser with `npx playwright install chromium`.

`SAFARI=1 npm run e2e` runs them in Safari's engine instead (`npx playwright install webkit`), over https, since Safari drops the site's cookies on a plain `http://localhost`. GitHub does this once a week, and the usual tests five times over ([automation.md](automation.md#scheduled-runs)).

`e2e/serve.mjs` builds the app, makes a fresh local database in `.wrangler/e2e` (wiped each run, so it never touches the one `npm run dev:worker` uses), applies every migration and runs `wrangler dev` on port 8791, with stand-in keys for Claude and Google. Daily days are picked on the spot when first opened. Rooms and new guests are rate-limited per IP, so every test and test player sends its own made-up `cf-connecting-ip`: specs import `test` from `e2e/helpers.ts`, not from Playwright.

These test the screens, the rooms (real WebSockets between players) and the Worker and app working together, at both widths. Keep the rules (scoring, matching, data) in the unit tests, where they're fast and exact.

- `ballpark.spec.ts`: two players in a room, from creating and joining to the final score, and a Daily lineup played to its results. Questions are random, so a test answers whatever comes up (a pick from the list, or a number that fits).
- `new-room.spec.ts`: every page that makes a room says so in plain words when it can't.
- `slice.spec.ts`: two players taking turns in a room (one heart each, so categories end fast) through all 5 categories to the final results, and a Daily pie played to its results. Categories are random, so a guess is a nonsense answer, or a different suggestion each time from a pick list.
- `dibs.spec.ts`: two players in a room (Bob too slow for Ann's word, Ann taking the best word), the host skipping the reveal, and both seeing who won; and a Daily played to its results. Grids are random, so the tests read each grid's word list from what the server sends (the room's WebSocket, the Daily's `start` response) and type words from it. A room's round runs on the room's own clock, so `serve.mjs` makes it 3 seconds, whatever the host picked (`DIBS_ROUND_SECONDS`); the Daily's 2 minutes run in the browser, so its test moves the page's clock on (`page.clock`).
- `her-name.spec.ts`: a Daily roll call through all 5 rounds (a woman from outside the round's category, a made-up name, then one who counts; the last with Give up) to its results; one begun under the old rules; and Name them all, whose list is still there after a reload. There are no rooms. Categories are random, so the tests read the list of women the browser downloads and name women from it; and a room for two, from the lobby to the saved results.
- `offside.spec.ts`: two players in a room through 3 rounds (Ann's pick hidden from Bob until both are in, then the reveal) to the final standings and its results page; and a Daily lineup of 5 picks to its results. Rounds are random, so players are picked from the list's suggestions; whether a pick fits the rule is left to the unit tests.
- `betcha.spec.ts`: two players through a 2-round game (two face-offs): a bid and a "Prove it!", then a raise and the call, each time naming just enough (after an answer that isn't on the list, in a listed category), so it ends early as "Proved it", to the winner. Rooms only. Categories are random, so the test reads each face-off's category from the room's WebSocket and names answers from its list (or, in an open one, answers we know are right, so no judging).
- `round-results.spec.ts`: a round's answers and then its standings, for 8 players, each fit on one small phone's screen (and a computer's) above the host's button, and open at the top. The rooms are made up in the test (`routeWebSocket`), so the server isn't used. Dibs' final standings too.
- `hivemind.spec.ts`: a 5-round game to the final standings: a match, the host's rulings, bets used once, and a third player who joins late.
- `long-names.spec.ts`: full rooms of the longest names people have, on a small phone and a TV: nothing splits, sticks out or runs off the screen.
- `results.spec.ts`: a results page tells a game that isn't there from one it couldn't load.
- `think-twice.spec.ts`: a puzzle answered and graded (the test answers `/api/grade` itself, so Claude isn't called), a hint, giving up, and progress kept after a reload.
- `sound.spec.ts`: Slice's music, listened to on its way to the speaker, plays on when the page is hidden on a computer, and stops and comes back on a phone.
- `account.spec.ts`: signed in, the home page's account menu: signing out, and deleting the account (it asks first), and what it says when either fails, or signing in does. Tests can't go through Google, so `serve.mjs` puts made-up accounts, already signed in, in its database (`accounts.mjs`).
- `friends.spec.ts`: friend requests in a lobby, joining friends from the home page and a game's page, the Friends page, and lots of friends playing at once.
- `home.spec.ts`: the main buttons the live check looks for (`scripts/home-buttons.mjs`), today's dailies in the page itself, Sign in for someone new (who isn't made a guest just by looking), each file asked for once, old addresses, and crash reports.
- `slow.spec.ts`: rooms on a slow connection (and in each game, that nobody can start alone). With the room's answers held back, each game's settings and ready button, a Ballpark guess and a Betcha bid still show at once; and something the room refuses is taken back, with a message.
- `dailies.spec.ts`: every game's Daily with right answers, checking that they count and that the total is the same everywhere. `npm run dailies` runs only this, on the live site's dailies for tomorrow, and keeps screenshots and notes ([automation.md](automation.md#tomorrows-dailies)).
- `helpers.ts`: a new player (their own browser session and IP, closed when the test ends: left open, they slow every later test), picking from a list, starting today's Daily, and choosing a lobby setting.

Rooms' countdowns (the 3-2-1s, and Betcha's intro) last half a second here, and Wildcard's reveals play on Faster (`ROOM_COUNTDOWN_MS`, set in `serve.mjs`), so the tests aren't mostly waiting. The live site never sets it.

Four run at a time (`workers`; fewer in Safari's engine). Traces aren't recorded normally, since that slows every test down: to look into a failure, run that test again with `npm run e2e -- e2e/<file> --trace on`, then `npx playwright show-trace test-results/<test>/trace.zip` steps through it. In GitHub Actions, the `e2e` job runs them, tries a failed test once more with a trace, and keeps the report and traces for 7 days if it fails again.

`checkLayout` (`e2e/layout.ts`) looks over a screen for what's easy to miss by eye: buttons side by side of different heights, buttons sticking out of their box, rows out of line, words split over two lines, text that's cut off or runs off the screen, and on a computer, a room that isn't 860px wide, a button as wide as the page, or text straight on a game's scenery. Each room game's test calls it on its main screens, so a new game's test should too. It can't tell whether a screen looks good, so still look at it full size.

`scripts/css-classes.test.mjs` (`npm test`) fails when a component names a CSS class that doesn't exist, which is otherwise silent.

## Testing on a TV

TV browsers are old. An LG C1 (2021, webOS 6) says it's `Chrome/87.0.3945.79`: Chromium 79's build number, with some newer parts, and it lays pages out like Chromium 87. So newer CSS and JavaScript (like `aspect-ratio`, `color-mix`, `:has()` and `dvh`) don't work there; `build.cssTarget` in `vite.config.ts` includes Chrome 87 so the build keeps the CSS fallbacks it needs (like `100vh` before `100dvh`). Its emoji are black and white, and Google's Noto Color Emoji needs Chrome 98, so it can't help. `scripts/tv/browser.mjs` runs Chromium 87 itself, telling the site it's an LG TV and sized like one (1920 × 1080), so the TV's screens can be checked against the site running locally (`npm run preview`, at http://yakpack.localhost:8787):

```bash
npm run tv open            # a window to use, at /tv (or: npm run tv open http://yakpack.localhost:8787/)
npm run tv start           # the same with no window, then: goto /tv, eval <js>, shot <file>, key ArrowRight, stop
```

It can't show what depends on the TV itself (its fonts and emoji, its speed, the remote's pointer): for those, look at the real TV. The browser isn't in the repo. It goes in `~/.cache/yakpack-tv` (138 MB, Intel-only, so Apple Silicon Macs need Rosetta: `softwareupdate --install-rosetta --agree-to-license`):

```bash
mkdir -p ~/.cache/yakpack-tv && cd ~/.cache/yakpack-tv
curl -O https://commondatastorage.googleapis.com/chromium-browser-snapshots/Mac/812851/chrome-mac.zip
unzip -q chrome-mac.zip && rm chrome-mac.zip
```
