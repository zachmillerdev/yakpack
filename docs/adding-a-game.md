# Adding a game

Start by copying the closest game: Dibs, Wildcard or Her name (a Daily in the browser, and rooms), Betcha (rooms only) or Think Twice (alone). Shared pieces should look like the other games', not be redesigned.

After step 1, `npm run typecheck` and `npx vitest run src/games/list.test.ts` name most of what's missing.

## Every game

1. **List it:** add it to `GAME_LIST` in `src/games/list.ts`. This is what the app, the Worker and the tests work from.
2. **Its page:** `src/games/<slug>/<Game>.tsx`, added to `PAGES` in `src/games/index.ts`. Give its outer element its own colors, and call `useDocumentTitle("My Game · Yak Pack")`. Buttons, panels and inputs are in `src/lib/ui/`.
3. **Its address:** add `/<slug>` and `/<slug>/*` to `run_worker_first` in `wrangler.toml`.
4. **Loading it fast:** add its page, and what it asks the API for first, to `PAGES` in `worker/page-preloads.ts`.
5. **Its link preview:** add it to `GAMES` in `worker/previews.ts`, with a 1200×630 image in `public/og/` (`games.png` until it has its own).
6. **Its card:** an icon at `public/icons/<slug>.svg`, and a small picture in `GamePreview` in `src/pages/YakPack.tsx`.
7. **Its guide:** `docs/<slug>.md`, linked from the README's table. Say what the code can't: the rules, why they're that way, where the data's from and how to rebuild it, and what goes wrong.
8. **Tests:** the rules and data beside the code, and an e2e test that plays a whole game (`e2e/<slug>.spec.ts`), with `checkLayout` on each main screen.
9. **Playtest it** before it launches: the `bug-hunt` skill, starting from a checklist in `.claude/playtests/<slug>.md`. Not in the nightly or weekly run: it costs too much.

A big built data file also goes in `.ignore` and `.prettierignore`.

## Scenery

A drawing behind a game's pages, so a computer's screen isn't mostly empty: `lib/ui/Scenery.tsx`, with `data-scenery` on the page (Offside, Ballpark, Her name and Slice; Wildcard's jungle and Hivemind's meadow came first, and are on phones and TVs too).

- It's one place, seen from one side: the page's background is its sky or wall, and the drawing is what's in front. Offside's stripes were a pitch from above, which clashed with one seen from the stands.
- It's quiet: a few shades close to the page's own colour, in a low strip along the bottom, with most of the screen left empty. Brighter, taller ones got in the way of the game.
- The cards and the buttons under them cover the middle, so what matters is at the sides. In the middle there's only ground, no higher than the gap under the page's last buttons (48px): anything taller is behind Leave room and Next in a short window.
- Text straight on the page needs something solid behind it. `checkLayout` looks for that, and `e2e/scenery.spec.ts` tries each game's pages in a short window.

## With a Daily

Set `daily: true`. How dailies work: [dailies.md](dailies.md).

1. `worker/<slug>-daily.ts`: a `DailyGame`, which says how to pick a day. Add it to `DAILIES` in `worker/daily-routes.ts`.
2. Played in the browser: a route to start and finish it, like `worker/dibs.ts`. Played in a room, like Slice's: `inRoom` in `DAILIES`, and `joinDaily` in the room.
3. Pages in `src/games/<slug>/pages/`: `Daily.tsx`, the past days' page and `Results.tsx`, routed in `src/App.tsx`. Add the past days' address to `PAST` in `worker/page-preloads.ts`.
4. **Bots:** how a made-up player scores on a day's items, in `GAMES` in `worker/bots.ts`, with a line in its test (which fails without one).

Its tile on the home page appears by itself.

## With rooms

Set `rooms: true`. How rooms work: [rooms.md](rooms.md).

1. `src/games/<slug>/protocol.ts`: its messages and what everyone sees. Shared ones come from `src/lib/rooms/protocol.ts`.
2. `worker/<slug>-room.ts`: a class extending `RoomServer`. The abstract members are what it has to fill in.
3. Add the class to `GAMES` in `worker/room.ts`, the one Durable Object for every game. Nothing in `wrangler.toml`.
4. The browser: `src/lib/rooms/FriendsCard.tsx` for the game's page, `useRoomSocket.ts` for the connection, `GameSwitch`, `RoomCode`, `YourName` and `RowEnd` in the lobby, and `RoomFooter` at the bottom of every screen.
5. A TV screen, `components/Tv.tsx`, added to `SCREENS` and `CARDS` in `src/pages/Tv.tsx`, and a logo in `src/lib/rooms/logos.tsx`.

`worker/rooms.test.ts` then tests everything shared on it.
