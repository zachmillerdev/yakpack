# Yak Pack

Yak Pack, a herd of games for curious minds, live at [yakpack.fun](https://yakpack.fun). Built with React, TypeScript and Vite, on Cloudflare Workers, D1 and Durable Objects. Every push to `main` deploys.

| Game                                                                | Address        | Daily | Rooms   | Guide                                      |
| ------------------------------------------------------------------- | -------------- | ----- | ------- | ------------------------------------------ |
| Slice: name the biggest slices of the pie                           | `/slice`       | Yes   | Up to 8 | [docs/slice.md](docs/slice.md)             |
| Ballpark: guess the number, scored on how close you get             | `/ballpark`    | Yes   | Up to 8 | [docs/ballpark.md](docs/ballpark.md)       |
| Dibs: find words in a letter grid                                   | `/dibs`        | Yes   | Up to 8 | [docs/dibs.md](docs/dibs.md)               |
| Betcha: bid on how many you can name, then prove it                 | `/betcha`      | No    | 2 to 4  | [docs/betcha.md](docs/betcha.md)           |
| Hivemind: say what your friends will say, and bet on it             | `/hivemind`    | No    | 3 to 8  | [docs/hivemind.md](docs/hivemind.md)       |
| Wildcard: name an animal that fits; the less known, the more points | `/wildcard`    | Yes   | Up to 8 | [docs/wildcard.md](docs/wildcard.md)       |
| Her name: how many women can you name?                              | `/her-name`    | Yes   | No      | [docs/her-name.md](docs/her-name.md)       |
| Offside: the biggest football numbers without breaking the rule     | `/offside`     | Yes   | Up to 8 | [docs/offside.md](docs/offside.md)         |
| Think Twice: brain teasers, graded by Claude                        | `/think-twice` | No    | No      | [docs/think-twice.md](docs/think-twice.md) |

## Guides

Read the one for what you're changing:

- [Adding a game](docs/adding-a-game.md)
- [Rooms](docs/rooms.md): multiplayer, TVs, switching games, names
- [Friends](docs/friends.md): friend requests, joining a friend
- [Dailies](docs/dailies.md): days, picking, Top %, streaks
- [The server](docs/server.md): routing, link previews, the database, signing in, errors
- [Testing](docs/testing.md): unit tests, end-to-end tests, old TV browsers
- [Sound](docs/sound.md): effects and music
- [Automation](docs/automation.md): automerge, screenshots in pull requests, scheduled runs

## Project layout

| Path                    | What it is                                                                                                            |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `src/games/list.ts`     | **The list of games.** The app, the Worker, the tests and the scripts all work from it. `index.ts` adds each page.    |
| `src/games/<game>/`     | A game: `<Game>.tsx` (its page), `components/`, `pages/`, `lib/`, and its rules as plain code beside them.            |
| `src/App.tsx`           | Every address on the site.                                                                                            |
| `src/pages/`            | Pages that aren't a game's: the home page (`YakPack.tsx`, `HomeSections.tsx`), `/tv` (`Tv.tsx`), friends, privacy.    |
| `src/lib/ui/`           | Interface pieces games share: `ui.module.css` (buttons, panels, inputs), the pick-list box, medals, timer bar, pager. |
| `src/lib/rooms/`        | The browser's side of rooms: the connection, the lobby's shared pieces, `protocol.ts`, and `tv/`.                     |
| `src/lib/daily/`        | The browser's side of dailies.                                                                                        |
| `src/lib/sound/`        | Sound effects and music.                                                                                              |
| `src/lib/data/`         | Lists more than one game uses: countries, presidents.                                                                 |
| `src/lib/`              | Other small helpers. `apiTypes.ts` has the shapes of the API's answers, `pick.ts` the pick lists' matching.           |
| `worker/index.ts`       | The server's routes, listed at the top. Rooms' are in `room-routes.ts`, dailies' in `daily-routes.ts`.                |
| `worker/room.ts`        | The one Durable Object behind every room, whatever the game.                                                          |
| `worker/room-server.ts` | What every game's room does the same. Each game's own rules are in `worker/<game>-room.ts`.                           |
| `worker/daily.ts`       | What every Daily does the same. Each game's picking is in `worker/<game>-daily.ts`.                                   |
| `worker/history.ts`     | Saving finished games, and reading them back.                                                                         |
| `scripts/<game>/`       | Builds a game's data (Dibs, Her name, Offside, Wildcard). Never edit a `data/` folder by hand.                        |
| `migrations/`           | The database's tables, as numbered SQL files. Never edit one that has run.                                            |
| `e2e/`                  | End-to-end tests: real browsers playing the built site.                                                               |
| `wrangler.toml`         | Cloudflare's settings.                                                                                                |

Unit tests sit next to the file they test.

## Running it on your computer

Requires Node.js.

```sh
npm install
npm run dev          # the site with live reload, at http://localhost:5173
```

Grading, multiplayer and the database need the Worker too. In a second terminal:

```sh
echo 'ANTHROPIC_API_KEY="your-key"' > .dev.vars   # once; .dev.vars is git-ignored
echo 'GOOGLE_CLIENT_SECRET="your-secret"' >> .dev.vars   # for signing in
echo 'SITE_ORIGIN="http://localhost:8787"' >> .dev.vars   # so Google sends you back here
npm run db:migrate:local   # once, and after each new migration
npm run dev:worker   # the Worker at http://localhost:8787; the app forwards /api requests to it
```

Without the Worker running, the game still works and falls back to letting you mark your own answers.

Other commands:

- `npm run build` type-checks everything and builds the app into `dist/`.
- `npm run preview` builds, then runs the app and Worker together the way Cloudflare does, at http://localhost:8787.

## Formatting and linting

- `npm run format` formats everything with Prettier (`.prettierrc.json`: 140 characters a line). `npm run format:check` only checks. Built data, and the category, puzzle and country lists, are left as they are (`.prettierignore`).
- `npm run lint` runs Oxlint (`.oxlintrc.json`): likely bugs, plus React's hook rules (hooks called in the same order every render, and effects listing what they use). It's used instead of ESLint because `typescript-eslint` doesn't support TypeScript 7 yet.

When a rule is wrong for one line, turn it off there with a reason: `// oxlint-disable-next-line react-hooks/exhaustive-deps`, as in `useRoomSocket.ts`.

## Styling

Styles use CSS Modules: each component imports its own `Name.module.css`, and class names are scoped to that component automatically. Each page defines its colors and fonts as CSS variables on its outer element (`.page` in `Home.module.css`, `YakPack.module.css` and `ThinkTwice.module.css`), including dark mode; use those variables instead of hard-coded colors.

Fonts are Google Fonts copied into the repo (`src/styles/fonts/`, with `fonts.css`), so pages don't wait on a second site and browsers keep the files for a year. Browsers download only the fonts a page shows. To add or change one, edit `FAMILIES` in `scripts/fonts.mjs` and run `node scripts/fonts.mjs`.

## Deploying

Cloudflare builds and deploys every push to `main`, which is every merged pull request (it runs `npm install`, then `npx wrangler deploy`, which runs `npm run build` first). If a build fails, the site keeps the last working version; the error is in the Worker's Builds tab in the Cloudflare dashboard.

The API key must be saved in the Cloudflare dashboard as a **Secret** named `ANTHROPIC_API_KEY` (Worker → Settings → Variables and Secrets). Plain text variables are replaced on every deploy; secrets are not. So must `GOOGLE_CLIENT_SECRET`, for signing in, and `GITHUB_ISSUES_TOKEN`, for [starting Claude on new crashes](docs/automation.md#crash-to-fix).

To change the grading model or the rate limit, edit `MODEL` or `[ratelimits.simple]` in `wrangler.toml`.

Domains: `wrangler.toml` lists yakpack.fun and www.yakpack.fun (which the Worker redirects to the bare domain). A domain must be added to the same Cloudflare account (and active) before a deploy that lists it, or the deploy fails. The Worker is called `yakpack` in Cloudflare; `name` in `wrangler.toml` must match it, or a deploy creates a new Worker.
