# Yak Pack

[![Coverage](https://img.shields.io/endpoint?url=https://gist.githubusercontent.com/zachmillerdev/c97456d1cee2e31852300fc6a8403fb9/raw/coverage.json)](https://github.com/zachmillerdev/yakpack/actions/workflows/test.yml)

Yak Pack, a herd of games for curious minds, live at [yakpack.fun](https://yakpack.fun). Each game lives at `/<slug>`. The games used to live at zachmiller.dev/games (see "Moving to yakpack.fun" below).

| Game                                                                                            | Address        |
| ----------------------------------------------------------------------------------------------- | -------------- |
| Think Twice: classic interview brain teasers, graded by Claude                                  | `/think-twice` |
| Ballpark: guess the answer, scored on how close you get, plus a Daily. Rooms of up to 8 players | `/ballpark`    |
| Slice: name the biggest slices of the pie, plus a Daily pie. Rooms of up to 8 players           | `/slice`       |
| Her name: how many women can you name? A Daily roll call, and a list that keeps growing         | `/her-name`    |
| Dibs: find words in a letter grid, plus a Daily grid. Rooms of up to 8 players                  | `/dibs`        |

Built with React, TypeScript and Vite, and hosted on Cloudflare Workers. Every push to `main` deploys automatically.

## Project layout

| Path                             | What it is                                                                                                                                                                             |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/main.tsx`, `src/App.tsx`    | `App.tsx` sets up the pages: `/` is Yak Pack, each game gets `/<slug>`, anything else shows "not found". `main.tsx` puts it on the page.                                               |
| `src/pages/`                     | The Yak Pack home page (`YakPack.tsx`, with Today's puzzles and Play with friends in `HomeSections.tsx`), the not-found page and the yak mascot (`Yak.tsx`).                           |
| `src/games/index.ts`             | The list of games. The Yak Pack page and the routes are both built from it.                                                                                                            |
| `src/games/think-twice/`         | Everything for Think Twice: `ThinkTwice.tsx`, its components, puzzles and helpers.                                                                                                     |
| `src/games/think-twice/puzzles/` | One file per puzzle, plus `index.ts`, which sets the question order. Most edits happen here.                                                                                           |
| `src/styles/global.css`          | Site-wide basics only. Each page sets its own colours and fonts in its own `*.module.css`.                                                                                             |
| `src/lib/`                       | Small helpers shared by every page.                                                                                                                                                    |
| `src/games/ballpark/`            | Everything for Ballpark. `questions.ts` holds every question and answer; `scoring.ts` the scoring.                                                                                     |
| `src/games/slice/`               | Everything for Slice. `categories.ts` holds every category and its answers (usually 8); `lists.ts` the lists players pick answers from.                                                |
| `src/games/her-name/`            | Everything for Her name. `categories.ts` names the roll call's categories; `women.ts` loads the women list and matches typed names.                                                    |
| `scripts/her-name/`              | Builds Her name's women list from Wikidata and Wikipedia (`build.mjs`, with each category's query in `queries.mjs`).                                                                   |
| `src/games/dibs/`                | Everything for Dibs. `themes.ts` lists the themes; `solver.ts` finds every word in a grid; `data/` is built by `scripts/dibs/build.mjs`.                                               |
| `scripts/dibs/`                  | Builds Dibs' word list, theme words and pre-made grids (`build.mjs`), leaving out `blocked.txt`.                                                                                       |
| `src/lib/rooms/`                 | The browser side of multiplayer rooms, shared by Ballpark and Slice: the WebSocket connection that survives phone drops (`useRoomSocket.ts`) and the reconnect secrets (`tickets.ts`). |
| `worker/index.ts`                | The server's routes: Think Twice grading (`POST /api/grade`) and creating Ballpark and Slice rooms.                                                                                    |
| `worker/ballpark-room.ts`        | One Ballpark multiplayer room (a Cloudflare Durable Object): players, host controls, timer. Saves each finished game to the database.                                                  |
| `worker/dibs-room.ts`            | One Dibs room: who called dibs on each word first, the round's clock. Saves each finished game. `dibs.ts` serves the Daily; `dibs-data.ts` holds the words and grids.                  |
| `src/games/betcha/`              | Everything for Betcha. `categories.ts` holds its categories; `schedule.ts` the order of face-offs.                                                                                     |
| `worker/betcha-room.ts`          | One Betcha room: face-offs, bids, bets, the clock for each step.                                                                                                                       |
| `worker/slice-room.ts`           | One Slice room: turn order, right and wrong answers, turn timers. Saves each finished game's standings.                                                                                |
| `worker/session.ts`              | Guest users and session cookies.                                                                                                                                                       |
| `worker/history.ts`              | Saving finished games, and reading them back for the history and results pages.                                                                                                        |
| `migrations/`                    | The database's tables, as numbered SQL files.                                                                                                                                          |
| `src/lib/apiTypes.ts`            | The shapes of API responses, shared by the Worker and the pages.                                                                                                                       |
| `wrangler.toml`                  | Cloudflare settings: the model, the rate limit, and how addresses are routed.                                                                                                          |
| `index.html`                     | The page shell Vite builds from.                                                                                                                                                       |

## Adding a game

1. Make a folder in `src/games/` with a component for the game, e.g. `src/games/my-game/MyGame.tsx`. Give its outer element its own colour tokens (see `ThinkTwice.module.css`), and call `useDocumentTitle("My Game · Yak Pack")`.
2. Add an entry to `GAMES` in `src/games/index.ts`: its `slug` (the address), title, tagline, facts and component.
3. Optionally, add a small preview picture for its card in `GamePreview` in `src/pages/YakPack.tsx`.

That's all: the card on the Yak Pack page and the `/my-game` address appear automatically. Also add the address to `run_worker_first` in `wrangler.toml`, so its link previews work.

## Editing Ballpark questions

Every question is in `src/games/ballpark/questions.ts`: the prompt, the answer used for scoring, the answer as shown, the unit, an explanation and a source. Questions with a unit other than a percent or a count should say the unit in the prompt ("in dollars", "in kilometers"). Never change an existing question's `id`.

Scoring (`src/games/ballpark/scoring.ts`) is 100 for an exact answer, about 90 for 25% off, 50 for a factor of 2 off, and close to 0 for a factor of 4. Percentages are compared in a way that also respects how close they are to 0% or 100%. Years (unit `year`) are compared by how long ago they were, so 10 years off is a big miss for 1969 but a good guess for 1096; being off by 20% of the time since the event scores 50. Only a spot-on guess scores 100: within 1.5% of the answer (enough for rounding, like 2.2 for 2.205), or exactly right for years and places in a sequence; anything else tops out at 99. A question whose answer most people roughly know (UN members, grams in an ounce) sets a `spread` to score more strictly: `1.1` makes 10% off score 50, `1.25` makes 25% off score 50. The browser and the room server share the same code.

When a question's answer is revealed, your guess plays out as an at-bat (`atBat.ts`, drawn by `AtBatField.tsx`). It's only for show; points are still the score. No guess in time, or a guess worth 0 points, is a strikeout (K); any other guess gets on base: a single for 1–49 points, a double for 50–89, a triple for 90–99, and a home run for 100, which lands in the bleachers behind the fence and stays there (with the "Home run!" celebration). Your ball flies first, to the crack of the bat, with your guess by the plate; the answer, the call ("Double!", over the field), how far off you were ("Too low by 38%") and everyone's points wait until it lands. The field has no labels, and an empty one waits under the guess box while you answer. Each player's at-bat shows as a tag in the results table (playing alone, one line instead of the table). With reduced motion turned on, it all shows at once.

Some questions are generated fresh for each game, with random numbers (`generated.ts`). Each kind comes up as often as any one fixed question (with 319 fixed questions and 8 kinds, about 1 in 327 each), independently for every question, so a game can have none of a kind, or several:

- "Name a country whose population is closest to X million". X comes from a real country's population rounded to a nice number, so there's always a good answer. The populations are in `countries.ts`, from the World Bank's 2025 estimates.
- "Who was the Xth president of the United States?" Picking a president 3 places away scores 50. The list is in `presidents.ts`; add each new president there.
- "What language has closest to X million native speakers?" Only languages with more than 10 million native speakers, in `languages.ts` (Ethnologue's figures, which count some varieties separately, like Egyptian and Moroccan Arabic).
- "What is the top speed of a cheetah, in miles per hour?", for one of the 100 animals in `animals.ts`. Each animal names its source.
- "In what year did … come out?", for one of the 100 movies and songs in `releases.ts`.
- Formula questions (`formulas.ts`): IQ and height percentages (from the bell curve), and how far each planet would be if the Sun were a basketball. Their numbers are picked at random, and the answers are calculated.

The country, president and language questions are answered by picking from a list with suggestions (`pickers.ts`). The pick is turned into a number (a population, or a president's place in order) and scored like a typed guess.

## How Ballpark multiplayer works

- `POST /api/ballpark/rooms` makes a room and returns a 4-letter code. Each code maps to one `BallparkRoom` Durable Object, which holds the room's state and every player's WebSocket (`/api/ballpark/rooms/<code>/ws`).
- Names must be unique within a room (ignoring case). Rooms hold up to 8 players. Anyone with the code can join mid-game and play from there (in Slice, they go last in the current category's turn order, with full lives).
- The host (whoever created the room) changes settings, starts the game, moves to the next question, removes players and starts another game. After a Slice or Ballpark game, the host's Play again starts the next one straight away with the same settings, and Change settings goes back to the lobby, to change the settings or switch games. If the host drops out, the longest-standing player gets the controls until they come back; if the host leaves, the next player becomes host.
- A question ends when everyone has answered or when the timer runs out. With no time limit, the host can remove a player who's stopped answering.
- Each browser keeps a secret token per room, so a refresh or a dropped connection rejoins as the same player with the same score. Leaving mid-game with Leave room keeps the player (and their points) in the room, and the home page fills in that room's code for 30 minutes: joining again under the same name, on any device, picks up where they left off. Until then they're skipped and don't take up a place. The same goes for anyone who dropped out, so a name of someone who's away can be taken over; leaving from the lobby removes the player completely. Joining under the name of someone who's here gets a default name instead (see Names).
- When the last player in a room leaves (Leave room), the room is deleted straight away. If everyone just drops (closes the tab, loses signal), it waits 30 minutes for someone to come back first. Rooms use WebSocket hibernation, so idle rooms cost nothing.
- The host can move the room to Slice, Dibs or Offside from the lobby's Game bar (see Slice's "Switching games").
- **On a TV:** as in Slice, a room can be shown on a TV from `/tv` (`components/Tv.tsx`). Each player gets a colour for it (`PLAYER_COLORS` in `protocol.ts`). The TV shows the lobby's QR code and code, then each question big, its clock and who's locked in (never what they guessed), then the reveal as a stadium scoreboard: "? ? ?" for a moment (`LIGHT_UP_MS`), then the answer lights up over everyone's guess, hit, points and total, ranked by total, with why that's the answer and its source along the bottom (phones show them too). Then the final standings. It plays the room's sounds (someone joining, a question starting, the answer lighting up, with a home run's fanfare if anyone hit one, the last 5 seconds' ticks while anyone's still to lock in, and the winner); phones play only their own (locking in, their at-bat, how they finished). No music. Phones' screens are unchanged. Dailies can't be shown on a TV.
- Durable Objects need a migration entry in `wrangler.toml` the first time they're deployed (already there as `v1`). If you ever rename the class, add a new migration rather than editing the old one.

## Slice

Each category has 5 to 8 answers (`MIN_ANSWERS`, `MAX_ANSWERS`); most have 8. An answer is worth its share of the category's total, rounded to whole points so the category adds up to exactly 100 (`splitPoints` in `categories.ts`; every answer is worth at least 1). Categories marked `order: "least"` (least populous, smallest) flip the shares: each answer is weighted by 1 ÷ its value, so the smallest gets the biggest slice. That can be very lopsided (Vatican City is most of the "smallest countries" pie).

Every category has a `topic` (`TOPICS` in `categories.ts`: films at the box office, an artist's top songs, what countries produce, and so on). A game never has two categories of the same topic, with friends (`pickCategoryIds`) or in the Daily pie (its `group`), so a game has a variety.

**Adding a category:** give it a `topic`, and add an entry to `DATA` in `src/games/slice/categories.ts`, with its answers biggest first (8 of them, unless it's a survey whose poll is too thin past 5–7), the number used for points (`value`), the number as shown (`valueText`) and a source. Never change an existing category's `id`. There are two kinds: If two answers tie for 8th place, make them one answer that accepts either name: label it "Gimli / Legolas", and give both names as aliases (see `lotr-screen-time`). Its `valueText` is just the number. In a pick-from-a-list category, give the other picks as `altIds` instead (see `electoral-votes`). `altIds` also covers one answer that several list entries stand for, like Dallas–Fort Worth.

- **Pick from a list** (`list: "country"` and so on): each answer's `id` comes from that list in `lists.ts`. Players get suggestions as they type, so lists should include plenty of wrong answers, or the suggestions would give the right ones away.
- **Free typing** (no `list`): players type anything. `match.ts` ignores capitals, accents, punctuation, spacing, a missing or extra "the" anywhere ("Love Way You Lie"), "u" for "you", "Mt"/"Mount" and company suffixes like "Inc."; forgives 1 typo in names of 5–8 letters and 2 in longer ones, but none in names under 5 letters ("Stay" isn't "Stan"), and never a different number ("GTA IV" isn't "GTA V"), though Roman and Arabic numerals are the same ("GTA 5" is "GTA V"); and accepts a lone last word that belongs to just one answer ("Bonds", "Superior"). Anything else has to be listed in the answer's `aliases` ("NYC", "The Rock"), including short forms that are right in context ("Sports" for Wii Sports); a similar name that's a different thing goes in its `not` list (see Tests). Set `noShortcuts: true` if last words are ambiguous (the Kardashians), `exactSpelling: true` where spelling variants are different answers (first names: Sophie isn't Sophia), and `people: true` if the answers are people.

**Survey categories** ("Survey says: …", ids starting `survey-`) are Family Feud–style: the answers are what people picked as their single favorite in a published poll (YouGov, Gallup), and `value` is the share who picked each. Only use polls that publish the full breakdown, not just the top 3. Stop where the tail gets too thin or too tied (at least 5 answers), and set `noShortcuts: true`, since lone last words ("chip", "Jack") are ambiguous.

How a game runs (`worker/slice-room.ts`, using the same room setup as Ballpark):

- The host picks 5, 10 or 15 categories (options above the number of categories that exist are greyed out), the lives each player starts every category with (1, 2 or 3; default 3) and the time per turn: 30, 45 or 60 seconds, or unlimited.
- The game starts with a 3-2-1 countdown showing the first category (`COUNTDOWN_SECONDS`, `startsAt` in the room; not in a daily pie). Guesses before it ends are ignored, and the first turn's clock starts after it.
- Players take turns naming one answer. A right answer scores its points; a wrong one, or running out of time, costs a life. Naming an answer that's already been found, or a wrong answer someone already tried, costs nothing: they're told so and keep their turn.
- A player with no lives left sits out the rest of the category (their turns are skipped). A category ends when all its answers are found or nobody has a life left, and then shows every answer. Everyone's lives are refilled for the next category. The first category's turn order is random; after that, the lowest total goes first, with ties in random order.
- During a category, the host can skip it with the New category button next to the category count (one tap, no confirmation). It's swapped for a random category this game hasn't used or skipped, points already found in it are taken back, and the turn order starts over. Everyone sees which category was skipped until the first guess in the new one.
- Disconnected players keep their place and lives and are skipped. With unlimited time, if someone drops out on their turn, they're skipped after 20 seconds (that doesn't cost a life). If the only players with lives left have dropped out, the others wait 20 seconds for them, then the category ends. If everyone drops out, the game pauses, with no clock running, until someone comes back.
- **On a TV:** a room can also be shown on a big screen everyone can see, by making the room there, at `/tv` (the home page's Play with friends says so, with the address to open in the TV's browser, and links to it for a TV that's opened the home page) (`src/pages/Tv.tsx`, with Slice's TV screens in `components/Tv.tsx`, and the parts every game's TV shares in `src/lib/rooms/tv/`). `/tv` (Yak Pack TV) starts on the games, one at a time in each game's own look: the remote's left and right on Create room switch games (`data-keep-arrows`, which `useArrowKeys` leaves alone), and Create room starts a new room there: nobody's in it yet, and the first to join becomes the host. On a phone the games are listed instead. A TV always makes its own room: there's no showing one made on a phone, and the room's code isn't kept in the address. The tab remembers it instead (`sessionStorage`), so a reload shows the same room again (or the game it's moved to), until the TV leaves or the room closes. While a TV shows a room, the room isn't deleted for being empty. The TV connects with `?screen=1`: it's not a player, can't send anything, and gets every update with an empty `you`. Its lobby shows two ways to join: a QR code of the invite link (`src/lib/QrCode.tsx`, drawn with `qrcode-generator`, which only the TV page downloads) or the room's code. Then it shows each category's pie, answers, whose turn it is and the scoreboard, laid out at 960 × 540 and scaled to fill the screen (so it looks the same on any TV). Rooms tell everyone how many TVs are connected (`screens`); while there's one, phones leave the pie, answers and scoreboard to it, and play only the sounds that happen to you, while the TV plays the rest and Slice's music (`sunnyHop`, the whole time apart from the 3-2-1 countdown, turned down for 3 seconds as a category or the game ends, so its sound stands out). Once a TV is connected, the lobby says so, and the host can disconnect it. The TV can leave too (Leave, in its header), back to the games; either way the room carries on, and phones go back to showing everything themselves as soon as the TV's gone, even mid-game. A TV that's switched off doesn't close its connection, so the room also watches its pings and lets it go after a minute without one (`worker/screens.ts`). Playing without a TV is unchanged. Daily pies can't be shown on a TV.
- **Switching games:** the lobby's Game bar, at the top (`src/lib/rooms/GameSwitch.tsx`), shows everyone the game; the host's Change opens a sheet of every game, and picking one moves the whole room to another game with rooms: Slice, Ballpark, Dibs or Offside (`SWITCH_GAMES` in `src/lib/rooms/switch.ts`). While a TV's showing the room, only to a game with a TV screen (`tv` in `SWITCH_GAMES`; every game with rooms has one now, and one without would show "Not on TV"). The room opens a room for the other game, with the same code if it's free there (a room that's moved away frees its code, so switching back keeps it), and with its host as host even if someone else gets there first (`worker/room-codes.ts`). Then it sends everyone, phones and TVs, a `moved` message: phones open the other game's room as the same name, and the others see who switched until the first game starts; TVs show the other game's room. Anyone who connects to the old room later is sent on too. Only in the lobby ("Play again" in Slice and Ballpark, "Change settings" in Dibs and Offside, go back to it after a game), and points don't carry over.
- **Starting from the home page:** Host a game's Create a room opens a Slice room, and the host picks the game from there. A room made or joined on Yak Pack's home page goes back there on Leave room (or Back), even after a game switch: the link carries `FROM_HOME` (`useOpenedFromHome` and `useFollowMove` in `src/lib/rooms/GameSwitch.tsx`). Being refused (room full, and so on) still shows on the game's page, saying why.
- **Names:** nobody has to pick one to create or join a room, and an invite link goes straight into the lobby. Without a name, or with one someone in the room already has, the room gives you a default name ("Shy Yak", `src/lib/rooms/names.ts`) that nobody else in the room has. In the lobby, your row's Edit (`src/lib/rooms/YourName.tsx`) changes it: a `rename` message, refused for a name someone else in the room has. Edit stands out while you still have a default name. A name you pick is remembered for your next room; a default one isn't. Names can't change once a game starts.
- **Joining from the home page:** a code is only one game's, so Yak Pack's Join with a code asks every game's rooms which has an open room with it (`GET /api/rooms/:code`, `findRoom` in `worker/room-codes.ts`, each room answering `GET /open`), then opens that game at `/<game>?room=CODE`. A room that's moved leaves only a pointer, so only one game answers.
- A game is saved as soon as its last category ends (before the host taps "See final results"), to `games` and `game_players` with `game_type = 'slice'`; the categories, who found each answer (by name) and each player's slice color are in the `settings` JSON. The results page rebuilds the answers from `categories.ts`, so a category that's later removed drops out of old results.

## Her name

Type as many women as you can. The women are everyone Wikidata records as a woman (female, a trans woman, an intersex woman and the like) with a Wikipedia article in at least 10 languages (about 72,000), plus a few people added or left out by hand in `scripts/her-name/people.mjs` where Wikidata's record misses or is wrong, in `src/games/her-name/data/women.json`. It's big (several MB), so the browser fetches it only when the game opens, and matches names itself: accents, punctuation and small typos are fine, other names count ("Queen Bey"), and so does first plus last name of a longer one ("Ruth Ginsburg"), but a lone surname never does. The Worker never loads the list.

- **Fame:** the list is sorted by her English Wikipedia article's views on a typical day last month (the median day, so a short news spike counts for little; a whole month in the news still does), so a woman's place in it is her fame rank. Displayed names are the English Wikipedia article titles. The tiers (`TIERS` in `settings.ts`): the top 1,000 are household names (+1), the next 4,000 well known (+2), the next 15,000 known (+3), the rest deep cuts (+5). The share text is two lines: "Her name #12 · 79 points · Top 12%", then how many of each tier you named in all, with 🤍 🩷 ❤️ ❤️‍🔥.
- **Daily roll call:** 3 rounds a day, 2 minutes each (Give up ends a round early), each a category from `categories.ts`. Categories in the same `group` (Singers, Pop singers) never share a day. It's a daily like the others (the same tables, Top %, streaks), but there's no room: the browser runs the rounds, then `POST /api/her-name/daily/:day/finish` saves each round's points and the women named (`worker/her-name.ts`). A round in progress is kept in the browser, so a reload carries on. After each round: the best-known women in the category you didn't name. The home card shows a stack of blank "Hello, my name is" tags until you've played, then fills them in with the three least famous women you named (picked when the roll call ends and kept in the browser for the day; on another device, looked up once from the saved game).
- **Name them all:** no timer, 1 point each. Your list is the `her_name_named` table (one row per woman), saved in batches as you type and moved to your account when you sign in.
- **Music:** both modes play Barrio Bloom (see Sound effects), with the speaker button at the top.

**Updating the list:** run `node scripts/her-name/build.mjs` (about half an hour from scratch: it streams last month's page views file from Wikimedia, about 6 GB). Downloads are cached in `scripts/her-name/.cache/` (git-ignored); delete it for a fresh pull. Then run the tests, which check the real list (`data.test.ts`).

**Adding a category:** add it to `categories.ts` and its Wikidata query to `scripts/her-name/queries.mjs`, rebuild, and check its count is sensible (over 1,000 where possible).

## Dibs

Find words by tracing neighbouring letters (diagonals too) in a grid: drag across them, tap them one at a time (tap the last one again to send), or type on a keyboard and press Enter. Words need 3+ letters. Points: 1 for 3 letters, 2 for 4, 3 for 5 and so on (`pointsFor` in `settings.ts`).

- **Themes:** each grid has one of 12 themes (`themes.ts`); its words score double. The lists are generous on purpose: any word a player would reasonably connect with the theme counts (a lion is nature too), and a theme can include another's words (`includes`: Nature includes Animals) (a 5-letter theme word is 6). Each grid also hides a common 8–9 letter word worth 20 (players see it as "the best word"; the code calls it the hidden word), revealed at the end with who found it.
- **Daily:** one 5×5 grid for everyone, 2 minutes. A theme isn't used again within 10 days (`repeatWindow`), then one of its grids is picked (`worker/dibs-daily.ts`). There's no room: the browser plays it and keeps your words in `localStorage` (a reload carries on, with the clock still running), then `POST /api/dibs/daily/:day/finish` sends the words; the server keeps only words really in the grid and works out the points itself (`worker/dibs.ts`). Results show the hidden word and the 5 best theme words you missed. The share text is "Dibs #12 · 31 points · Top 18%", then the word count and whether you found the hidden word.
- **Play with friends:** rooms of up to 8 (`DibsRoom`). The host picks a mode, 5×5 or 6×6, and 1, 2 or 3 minutes. Everyone plays the same grid at once. In **Dibs** (the usual mode), the first to send a word claims it ("calls dibs"), and nobody else can score it. In **Share**, everyone who finds a word scores it (a claim's `also` lists everyone after the first), and when the round ends, a word only one player found scores double (`RARE_TIMES`; not the hidden word, worth plenty already) and is marked `rare`: the reveal says "Only Ann ×2", and the standings show each player's words and rare words. The room handles one message at a time, so the first to arrive wins. Nobody sees points or anyone's words during the round; trying a word someone already took says "Too slow! Ann called dibs on TIDE". When the clock runs out, a reveal (`Reveal.tsx`) traces every word on the grid again, lowest points first, in the colour of whoever called dibs, adding to their score; every word gets the same time, 0.5 to 1.2 seconds (about 24 seconds in all, longer for very big games), the hidden word comes last. The host has Faster (once: the rest plays twice as fast, `speedReveal`) and Skip (to the end, `skipReveal`), for everyone, TV included. It plays once per round in a tab. Then: standings, who found the hidden word, and the 3 best theme words nobody claimed. "Play again" deals a new grid with a theme not used in the room's last 6 games. The home page's "Your games" card shows how many games with friends you've played and your 1st, 2nd and 3rd places (`GET /api/dibs/stats`; games you played alone don't count, and a tie counts as the shared place).
- **On a TV:** as in Slice, a room can be shown on a TV from `/tv` (`components/Tv.tsx`). Phones keep their own grid. The TV shows the lobby's QR code and code, then the round's countdown, grid, theme and clock, and how many words each player has called (never which: they still wait for the reveal), then plays the reveal and shows the standings. It plays the room's music (`musicBox`, all the time apart from the 3-2-1 countdown, and quieter during the reveal, with `setMusicLevel`) and the shared sounds (the countdown, "Time's up!", the reveal); phones play only their own words' sounds, and during the reveal they say to watch the TV until it's done: the TV tells the room when it has finished (`revealDone`), so every phone shows the standings with it. (A TV's browser runs behind, so phones don't go by the clock; if the TV never says, they move on 5 seconds after it should have finished, `revealMs` in `Reveal.tsx`.)
- **Switching games:** as in Slice, the host can move the room to another game from the lobby's Game bar.
- **Words:** ENABLE (a public-domain word list, about 168,000 words of 3–15 letters) minus `scripts/dibs/blocked.txt` (slurs and words about sexual violence; swear words count) and their plurals and endings. After editing it, `node scripts/dibs/build.mjs --words-only` rebuilds just the word list, keeping the grids. Only the Worker loads it (`data/words.ts`, about 1.8 MB); the browser gets each grid's word list from the server. The "missed" lists show theme words only, since ENABLE has many obscure words.
- **Grids:** 200 pre-made per theme per size (4,800). Each hides its long word along a path, has a few short theme words laid in, and is filled with letters weighted toward the theme. A grid is kept only if its hidden word is the longest word in it (nothing else as long), no blocked word can be traced in it, and it has enough words (5×5: 6+ theme words, 60+ words; 6×6: 8+ and 100+). Grids are stored as `"LETTERS:hidden"` and named by size, theme and index (`5-food-12`), which is what games save.

**Rebuilding the data:** `node scripts/dibs/build.mjs`. After changing a theme, `node scripts/dibs/build.mjs --themes-only` rebuilds just the word and theme lists, keeping the grids (delete that theme's `theme-<id>-*.json` in the cache first, so Claude is asked again). After adding a rule for grids, `--fix-grids` rebuilds only the grids that break it, each in its own place, and keeps the rest (and any listed in its `KEEP`, like a Daily already played). It downloads ENABLE once, and asks Claude (`ANTHROPIC_API_KEY` from `.dev.vars`) for each theme's words and hidden words, keeping only real words in the list. Both are cached in `scripts/dibs/.cache/` (git-ignored), so a rerun is free; delete a theme's files there to ask again. The game never calls Claude. A rebuild makes new grids, so games saved before it would show different letters: keep old grids' indexes or don't rebuild once it's live.

## Betcha

Rooms only, 2 to 4 players (Start stays off with 1). A game is 1, 2 or 3 rounds, and a round is every pair facing off once (`schedule.ts`; the next round swaps who bids first). Each face-off, in `BetchaRoom` (`worker/betcha-room.ts`), which keeps every deadline:

1. **Intro** (`INTRO_MS`): the two names, then the category and how many are on the list.
2. **Bidding:** turns of 10 seconds, "Betcha I can name N", each bid higher (at most the list's size, or 30 in an open category), until one says "Prove it!" (said for them when the bid is already the most there can be). Running out of time bids 1 with no bid yet, and is a "Prove it!" after.
3. **Betting:** the players sitting out bet the one naming does or doesn't make it (±2), or pass. It ends after 10 seconds or once they all have, and is skipped with nobody sitting out.
4. **Naming** after a 3-2-1 (`startsAt`), for the room's 1, 2 or 3 minutes. A listed category (`categories.ts`, from Slice's lists) checks each answer as it's typed (`checkAnswer`, Slice's matching) and ends as soon as there are enough; the one naming hears what didn't count ("France isn't on the list", a `notice`). An open category ("Pizza toppings") takes anything, with "I'm done" once there are enough; it ends by itself once enough are on our list (below), and skips the judging when time's up with nothing to judge or enough sure. Answers we'll need the judge for show gold with a "?", as do their pips.
5. **Judging** (open categories only, no clock shown): each open category lists some answers we know are right (`OPEN_KNOWN` in `categories.ts`; not all of them), in any capitals, singular or plural, or by another name, but with no typos (a near miss is often a different real thing: "Speakers" aren't "Sneakers"). Those start ✓; the judge decides the rest with a ✓ and ✗ on each row (they're at the top), and can change any. Done stays off until every answer is decided; the count and Done stay at the bottom of the screen. After 5 minutes, anything undecided counts, so a judge who wanders off can't stall the game. The judge is the host, or when the host is naming, the first player sitting out, or with nobody sitting out, the one who called it. Phones and the TV name the judge from the bidding on (`judgeLine` in `lib/text.ts`: "Ann judges, or Cy if Ann names" until it's settled).
6. **Result:** "Time's up!" (or "Got 'em!") for a moment (`ENDING_MS`), then a "Proved it" or "All talk" stamp. Made it: they score their bid. Fell short: the caller scores it. Then the host's Next.

Every step slides in, and moments get their own movement (the names slam in, a bid's ticket pops, the 3-2-1 pulses, answers pop in, the stamp lands); reduced motion turns it off. Phones show everything, so a TV isn't needed. A TV (`components/Tv.tsx`) shows the same steps big and tells the room once its result has played (`revealDone`); the host's Next waits for that, or for 5 seconds after it should have. The room's sounds play on the TV, or on every phone without one; your turn and your answers' sounds are always on your phone. Players can't join once a game's started (except to come back), a face-off with a player who's left is skipped, and games aren't saved.

## Offside

Get the biggest number you can of one stat, keeping to the round's one rule: a max on another stat ("Max 3 Premier League titles"), or a filter on what kind of player counts ("Spanish players only"). The UI says "Max", not "limit". The stats (`STATS` in `settings.ts`): Premier League goals, appearances, titles, clubs and seasons, Player of the Month awards and PFA Team of the Year picks; and over a whole career European appearances, career appearances and goals (all competitions), international caps, Champions League titles, FA Cups, League Cups, league titles abroad (top flights outside England), Golden Boots and PFA Player of the Year awards; and from the season-by-season table, seasons with 10+ Premier League goals and the most goals in one season (the season shows under the pick's name). They're shown in words, not icons: in full in the question and limit ("Premier League goals"), and as short column headings over a team's numbers ("PL goals", "Career goals"). An offside pick scores nothing: one that doesn't fit the filter, or one that would take you over the max (in the Daily, its share of the max doesn't count either, so the next pick has the same room). Games finished before this (`OFFSIDE_SCORES_NOTHING` in `worker/history.ts`) took a share off for going over instead, and keep their old scores.

- **Filters** (`filters.ts`; the list is `filters.json` and the nations `nations.json`, both by hand): a nation (from the article's nationality categories and senior national teams, so Diego Costa is Brazilian and Spanish), a main position (the first in the infobox; a winger is a midfielder and a forward), born in a decade (or before 1970), under 5′8″ or 6′3″ and taller, played in the Premier League in a decade, World Cup or Euros winners, and played in a World Cup final or semi (starting or coming on; playing in the final counts for the semi too). **Seasons rounds** are filters that count only some seasons: a single season from 2010–11 (goals only: too many players play all 38 games), 3, 5 or 10 seasons, a big club's era ("Man Utd, 2004–05 to 2009–10"; big six only), by age ("Before turning 21", "After turning 33", their age when the season started on 1 August, from the infobox's birth date) and title-winning seasons (each season's champions are worked out from the players' Honours sections). A pick scores only what they did in those seasons (`statOf` in `data.ts`, `windowRows` in `filters.ts`), and one who didn't play in them is offside; the column shows the club for a single season, the seasons played in for a span, or how many title seasons. A room counts single seasons, spans and club eras as three pairings. The search lists everyone the article can judge (a player with no height in their article sits out height rounds); a pick that doesn't fit scores nothing, which is offside. The rule box shows the filter with its icon ("🇪🇸 Spanish players only", nothing more), and the team's last column what each pick is (Nation 🇪🇸, Position DEF, Born 1994, Height 5′7″, PL years 2001–09, World Cup 2010, WC final 2006): red when it doesn't fit, with the pick's number struck through.
- **Daily lineup** (`/offside/past-lineups` for past ones; `/offside/past-dailies` still goes there): one round for everyone ("most goals, max 3 titles" or "most goals, Spanish players only"; on screen it's a round, in the code a question), a team of 5 under a shared limit or filter. Each pick is final, and its numbers show as soon as it's added; the limit bar fills up, and an offside pick is struck through, with a toast for a moment ("🚩 Offside! Thierry Henry scores nothing"). The rule always stays yellow. No room: the browser keeps your picks in `localStorage` (a reload carries on) and `POST /api/offside/daily/:day/finish` sends the team; the server checks the players and works out the score (`worker/offside.ts`). `GET …/question` gives the question without starting it, for the home card. The results show the score with Top % beside it (just the number: the question's chips above it say what it counts), your team with a square per pick (🟩 at least 75% of the best team's average pick, 🟨 at least 40%, 🟥 less), and the best possible team underneath. The share text is "Offside #12 · Top 8%" and the squares, with 🚩 in place of each offside pick's: no numbers, so it doesn't give the question away. A question isn't used again within 14 days. The home card shows the lineup's name beside a small pitch (on a phone; a big one on the left on wider screens), and keeps the question hidden until you've started: it doesn't even ask for it.
- **Play with friends:** rooms of up to 8 (`OffsideRoom`). The host picks 3, 5 or 10 rounds and 30, 45 or 60 seconds each, or unlimited (a round then waits for everyone). Everyone picks one player a round (the same player is fine); picks stay hidden, with a ✓ for who's answered, until everyone's in or time's up. Then the reveal: each pick, its numbers and its points out of 100 (against the best possible answer; 0 if offside), and the best answer. The host moves on; after the last round, the standings are saved, with each round's picks, for `/offside/results/:id`.
- **On a TV:** as in Slice, a room can be shown on a TV from `/tv` (`components/Tv.tsx`). Each player gets a colour for it (`PLAYER_COLORS` in `protocol.ts`). The TV shows the lobby's QR code and code, then each round big, its rule in referee yellow, its clock and who's picked (never who), then the reveal as a VAR check (`lib/var.ts`): each pick in turn, lowest points first, "Checking…" for a second and then the call ("✓ Onside · +82", "🚩 Offside · +0" or "No pick"), then the best answer, then a scoreboard of everyone's pick, its numbers and points, ranked by total. Then the final standings. Phones leave the reveal to the TV: they show "Watch the TV", and the host's phone has Next round, which comes on once the TV says its check is over (`revealDone`, which only a TV can send), or 5 seconds after it should have been, if the TV never says. Only the TV plays sounds, and Offside has its own (in `src/lib/sound.ts`): a referee's whistle for kick-off, two blasts and a thud for an offside call, a flick and a bright "yes" for an onside one (bigger for a better pick), a drum roll for the best answer, and short-short-long into the winner's chord at full time. Joining, the next round and the last 5 seconds' ticks use the shared sounds. Phones have none in Offside.
- **Switching games:** as in Slice, the host can move the room to another game from the lobby's Game bar.
- **Rounds** (questions, in the code): pairs like goals/titles, appearances/clubs, goals/caps (great scorers their country ignored), European appearances/titles, career goals/Premier League goals (stars who barely played here), Champions League titles/titles, League Cups/titles, Player of the Month awards/titles and goals/Player of the Month awards (scorers who never won it); with friends also a few that suit one player, like appearances/goals (defenders who never scored). A room game uses a different pairing each round before any comes back. Each limit's best answer is worked out exactly at build time (a small DP over the players), and a limit is skipped when it wouldn't change the best answer. Filter rounds (`goals-only-spanish`) ask for the most goals or appearances with a filter: the best answer is the top of the filtered list, and a filter is skipped when it doesn't change the best answer or leaves fewer than 30 players. A room counts each kind of filter (nation, position…) as one pairing. They're in `data/questions.json`.

**The data:** `node scripts/offside/build.mjs` reads every article in Wikipedia's "Premier League players" category (cached in `scripts/offside/.cache/`, git-ignored; `--refresh` downloads them again, about 15 minutes, free) and writes `data/players.json` (one player per line, left alone by Prettier): each player with 20+ Premier League games, their goals, games, titles and clubs, and their traits for filters (nations, main position, birth year and day, height, Premier League seasons, World Cup and Euros wins, and every Premier League season's club, games and goals, compact: four numbers a season, with the clubs and each season's champions in `data/clubs.json`). Famous players with fewer (Higuaín, Larsson, Piqué) are in too: those whose English Wikipedia article gets 500+ views on a typical day (the median of the last 60 days, from Wikipedia's free page-views API, cached), as long as they aren't at a Premier League club this season (new arrivals pass 20 games soon enough, and their views are inflated by the news). Premier League appearances and goals come from the article's statistics table (`parse.mjs`, which copes with cells stretched over several rows, the league before or after the season, and tables with no league column), as do European appearances (its "Continental" or "Europe" column) and career appearances and goals (its "Career total" row, read by its "Total" headings; when the written total has a typo, the competitions are added up instead; unknown when the row is incomplete, like "854+" or blank cups); caps from the infobox (senior national teams only); titles, cups and awards from the Honours section (as a player, not a manager; league titles abroad are counted one by one, from the leagues in `LEAGUES_ABROAD`, so an Apertura and a Clausura are two). Player of the Month awards and PFA Team of the Year picks come from Wikipedia's lists of winners ("Premier League Player of the Month" and the four "PFA Team of the Year (1990s)"-style decade articles, Premier League teams only), cached too. World Cup finals and semis played in come from the line-ups in each World Cup's "final" and "knockout stage" articles since 1982 (or a semi's own article, like "Brazil v Germany (2014 FIFA World Cup)"): starters and subs who came on, not the unused bench (`lineup` and `matches` in `parse.mjs`; cached in `world-cup-pages.json`). Some tables lump European games in with other cups under "Other": for those players they're added up from the club-season articles their article links to ("2009–10 Everton F.C. season", `seasonEurope` in `parse.mjs`; cached too; whether the club was in Europe that season comes from the season's infobox), which can miss a few summer Intertoto games. Players whose article has no table we can read get their Premier League games and goals from the same club-season articles, for each club spell in their infobox (`clubSpells`, `seasonLeague`), but only when every season can be read and the games match the infobox's league games for each spell; their career totals and European games stay unknown. "Premiership" counts as the Premier League (some tables call it that). Short club names in tables ("Blackburn", "Tottenham") are read as the full name (`CLUB_NAMES` in `parse.mjs`); a table whose rows leave out the club makes that player's club count unknown. When a season can't be read (a loan, an odd table), or a table has no career total, that stat is unknown, and the player sits out rounds that use it (`knows` in `data.ts`). About 2,500 players; a few hundred fringe ones have no readable table. Wikipedia's numbers come from Soccerbase and can be a game or a goal off the official ones (Le Tissier has 101 goals, not 100). The Premier League's own stats can't be used: its terms forbid building a database from its site. Players are saved by their Wikipedia title, which a rebuild doesn't change. Rebuild at the end of each season, then run the tests: `data.test.ts` checks well-known players against their official numbers.

## Link previews

When a link to the site is shared (iMessage, WhatsApp, Slack, Discord…), the card comes from tags in the page's HTML: these apps don't run the site's JavaScript. `index.html` has the whole site's preview, and for the app's pages the Worker swaps in each page's own (`worker/previews.ts`, which is why `run_worker_first` in `wrangler.toml` includes the pages):

- `/` and each game's page: its title, tagline and image.
- A room invite (`/slice?room=KQTR`): "Join my Slice game", with the room code.
- A game's results (`/slice/results/…`): who won and with how many points, read from the database.

The images are in `public/og/` (1200×630). To add a game, add it to `GAMES` in `previews.ts` with an image. Apps cache previews, so a link shared before a change can keep its old card.

## Tests

`npm test` runs the tests (Vitest). Each test file sits next to the file it tests. There are three sets (`test.projects` in `vite.config.ts`), run one with `npx vitest run --project ui`:

- `app`: the game rules and data (`src/**/*.test.ts`), in Node.
- `ui`: the screens (`src/**/*.test.tsx`), with React Testing Library in a stand-in browser (happy-dom).
- `worker`: the Worker (`worker/**/*.test.ts`), inside Cloudflare's Workers runtime (`@cloudflare/vitest-plugin`).

`npm run coverage` runs them and reports coverage: the share of lines the tests run, counting all the code (the app and the Worker), not just the files with tests. It's written to `coverage/` (not committed). It uses Istanbul, since V8's own coverage doesn't work inside the Workers runtime.

GitHub Actions (`.github/workflows/test.yml`) runs the type check, lint, format check and tests with coverage on every push. On `main`, it also posts the coverage to a Gist that the badge at the top reads. That needs a public Gist with a file named `coverage.json`, its id saved as the repository variable `COVERAGE_GIST_ID`, and a GitHub token that can edit Gists saved as the secret `GIST_TOKEN` (repo → Settings → Secrets and variables → Actions). A failing check doesn't stop Cloudflare from deploying.

Slice, in `src/games/slice/`:

- `match.test.ts`: how typed guesses are matched, one kind of guess at a time (capitals and punctuation, a missing "the", typos by length, numbers, last-name shortcuts, names cut short, names marked as a different thing).
- `categories.test.ts`: every category's data (5 to 8 answers, 100 points, pick-list ids that exist), and for every free-typing category, that each answer counts under its name and aliases, plus the guesses in `categories.expectations.ts`.
- `categories.expectations.ts`: per category, guesses that must count (including what's right in context: "Sports" is Wii Sports among Wii games) and guesses that must not ("Zelda" when two Zelda games are on the list). For pick-list categories (`PICK_EXPECTATIONS`), list options that must not count: the real answers just below the top 8 and common wrong guesses (at least 3), plus tied answers that must. **Every new category needs an entry here**, or the tests fail.

When a guess that's right in context isn't accepted, add it to the answer's `aliases`. When the matching accepts a different thing with a similar name ("Disneyland Paris" for Disneyland, "The Fast and the Furious" for Fast & Furious), add it to the answer's `not`. Then add both to `categories.expectations.ts`.

Ballpark, in `src/games/ballpark/`:

- `scoring.test.ts`: scoring (exact, factor of 2, percentages near 0% and 100%, years, places in a sequence), reading typed guesses ("1.5k", "$142m", "2 billion"), the scale buttons, and how numbers are shown.
- `questions.test.ts`: every fixed question's data: unique ids and prompts, a sensible answer for its unit, the unit named in the prompt, a source, and that typing the answer scores full marks.
- `generated.test.ts`: every generated kind of question builds a valid question for hundreds of random setups, picked questions always have a good option to pick, and a game's questions are all different and mostly fixed ones.
- `pickers.test.ts`: the country, president and language lists, and how they're searched and suggested.
- `atBat.test.ts`: which at-bat each score is, and how far off a guess is in words, for every kind of unit.

The screens. These render the real app (`src/test/render.tsx` puts `App` in a memory router at any address) and act like a player: typing, clicking and reading what's on screen. Nothing talks to a server: `src/test/api.ts` answers `fetch` from routes each test sets up (`api({ "GET /api/me/games": [...] })`), and `src/test/socket.ts` stands in for WebSockets, so a test plays the room server's part (`ws.receive({ type: "state", room })`, then checks `ws.messages`). `src/test/audio.ts` stands in for Web Audio. Storage is cleared between tests (`src/test/setup.ts`).

- `src/pages/pages.test.tsx`: Yak Pack (the home page) and the not-found page.
- `src/games/ballpark/Ballpark.test.tsx` and `src/games/slice/Slice.test.tsx`: each game's home page (creating and joining rooms, invite links, the Daily card, recent games) and room (lobby settings, guessing or picking, reveals, final scores, refusals, leaving, reconnecting, a Daily's room).
- `pages/pages.test.tsx` in each game: your games and a game's summary.
- `src/games/ballpark/components/AtBatSounds.test.tsx`: which sounds the reveal plays, and when (the bat's crack at take-off, the rest on landing).
- `src/games/ballpark/components/RevealPanel.test.tsx`: the answer reveal's at-bat: the scores held back until the ball lands, each call, strikeouts, and everyone's tags.
- `src/games/think-twice/ThinkTwice.test.tsx`: answering, grading (and marking your own when it fails), hints, keyboard shortcuts, filters, the answer sheet and saved progress.
- `src/lib/daily/Daily.test.tsx`: both games' daily results pages, sharing, playing a day, and the list of past days.
- `src/lib/rooms/useRoomSocket.test.tsx`: the room connection: reconnecting with backoff, the heartbeat, taps made while offline, errors and leaving (with fake timers).
- `src/lib/sound.test.tsx`, `src/lib/session.test.tsx`, `src/games/ballpark/lib/viewport.test.tsx`: sound effects, the guest session, and the phone keyboard fix.
- `src/games/her-name/HerName.test.tsx`, `women.test.ts`, `data.test.ts`: Her name's screens (a whole roll call with the clock faked, sharing, results, Name them all) on a small made-up list; name matching; and checks on the real list (famous names that must match, categories that must be big enough).
- `src/games/dibs/Dibs.test.tsx`, `solver.test.ts`, `data.test.ts`: Dibs' screens (the home cards, a Daily played to the end, a room's lobby, round and game over); finding words in a grid; and checks on the real data (every grid's hidden word can be traced, no blocked word can, enough theme words, themes catch the right words).
- `src/pages/AccountButton.test.tsx`: the sign-in button (not on a TV), the failed message, the account menu and signing out.

The Worker, in `worker/`. These get the Worker's bindings from `wrangler.toml`: a local D1 database with every migration applied (`test/setup.ts`), real Durable Objects, and the rate limits. Each test file starts with an empty database, shared by the tests in that file. `test/helpers.ts` makes guests (with session cookies) and WebSocket clients; `test/rooms.ts` joins rooms and reaches into a room's Durable Object (to move a clock into the past, then run its alarm). The Claude API key is a stand-in (`test-key`), so no test can call the real API; grading tests fake Claude's replies.

- `session.test.ts`: guest users and session cookies (only a hash stored, expiry pushed back, merged guests, the rate limit).
- `dibs.test.ts`: Dibs' grids and points, the Daily (themes not repeated within 10 days, only real words counted, saved once) and rooms (first to claim a word gets it, the clock, saving, play again, back to the lobby, kicking, cleanup).
- `her-name.test.ts`: Her name's roll call (two rounds a day, never the same group; starting, finishing once, Top % and streaks; bad saves refused) and the Name them all list (once each, moved on sign-in).
- `auth.test.ts`: signing in with Google (Google's token endpoint faked): a guest becomes the account, a new browser joins it bringing its guest games, cancelled or tampered sign-ins change nothing, safe return pages, signing out.
- `api.test.ts`: votes, history lists, creating and joining rooms, grading (with Claude's replies faked), the nightly run, unknown addresses.
- `daily.test.ts`: picking days (numbering, no repeats within 21 days, Ballpark's generated questions), plays counted once, streaks, Top %, leftovers and results, and who can open a day's room.
- `history.test.ts`: saving Ballpark and Slice games (shared places for ties, no user ids in results, all or nothing) and reading them back.
- `sites.test.ts`: www.yakpack.fun redirects to yakpack.fun.
- `previews.test.ts`: each page's link preview, with a stand-in for the built `index.html` (so no build is needed).
- `ballpark-room.test.ts` and `slice-room.test.ts`: whole games over WebSockets between players: joining, host controls, guesses, timers, leaving and coming back, kicking, cleanup, saving, and each game's Daily.

## Formatting and linting

- `npm run format` formats everything with Prettier (`.prettierrc.json`: 140 characters a line). `npm run format:check` only checks. The category, puzzle and country data is left as it is (`.prettierignore`), one answer to a line.
- `npm run lint` runs Oxlint (`.oxlintrc.json`): likely bugs, plus React's hook rules (hooks called in the same order every render, and effects listing what they use). It's used instead of ESLint because `typescript-eslint` doesn't support TypeScript 7 yet.

When a rule is wrong for one line, turn it off there with a reason: `// oxlint-disable-next-line react-hooks/exhaustive-deps`, as in `useRoomSocket.ts`.

## Sound effects

Ballpark and Slice rooms, and Dibs, have sound effects, made in the browser with Web Audio (`src/lib/sound.ts`): no audio files, except Her name's music. Melodic sounds share one "wooden" voice (short, dry knocks); cracks, whooshes and the crowd are filtered noise.

- Each game has a `lib/useSounds.ts` that watches the room and calls `play("name")` when something happens. To add a sound, add it to `SOUNDS` in `sound.ts` and play it from there.
- Sounds are timed to the animations they go with, so change them together: the heartbreak to the big heart (`Hearts.module.css`), the "right" notes to the slice popping in, `allFound`/`roundOver` to the banner's delay (`.over` in `Slice.module.css`), the winner's chord to the medal, and `homeRun` to the "Home run!" banner and confetti (`Celebration.tsx`). In Ballpark's reveal, the bat's crack (`batCrack`) plays as your ball takes off and a strikeout's `strike` pops into the mitt as the pitch arrives (`AtBatField.tsx`); how close you were plays as the ball lands, and a home run's crowd and organ (`homeRun`) come with the celebration once it clears the fence.
- In Slice, things that happen to other players play at half volume, so several phones in one room aren't a chorus. Ticks play through the last 5 seconds of your turn (`FINAL_SECONDS`), and through the countdown at the start of a game. With a TV showing the room, phones play only what happens to you and the TV plays everything else, ticks included.
- In Dibs, each letter traced knocks a step higher than the last (a pentatonic scale, so it never hits a wrong note); a new word plays a run of notes (longer for a longer word, with a sparkle for a theme word, a fanfare for the hidden word); an old word two dull knocks; and a word that isn't one a soft buzz, with the red shake.
- **Music:** Dibs plays a background loop, Music box (130 BPM, 24 bars, about 44 seconds: chimes alone, building a layer at a time to everything playing for 4 bars, then back down), while the Daily's clock runs (not with friends, where every phone would play it at once) (`startMusic`/`stopMusic` in `sound.ts`, started from `Play.tsx`). Loops are written as notes in `LOOPS`, in C major like the effects so those land in tune on top. Notes come out quieter than a recorded track, so each loop has a `volume` that brings it up to about Her name's level (measured in the browser: about −26 dB on average for Her name's track); sound effects are turned up too (`EFFECTS_VOLUME`), to stand out over the music. `sunnyHop` is Slice's (128 BPM, 16 bars, 30 seconds: chimes, then bass, then shaker, then the tune twice), played on a TV showing a room and during the Daily pie (`useSliceMusic` in `slice/lib/useSounds.ts`; not in rooms with friends).
- **Recorded music:** Her name plays Barrio Bloom (118 BPM, `public/music/barrio-bloom.m4a`, in `TRACKS`) while a Daily roll call round's clock runs and the whole time in Name them all. It's a recording, not notes, and in E minor, so any sound effects added to Her name should be in E minor too. The file is AAC (480 KB): browsers drop the silence AAC files start with, so it loops without a gap (`playTrack` skips it if one doesn't). To change the track, keep it an exact number of bars long and update `seconds`.
- **Recorded ahead of time:** building sounds note by note as they play is real work, and a slow device (a TV's browser) falls behind and stutters. So each sound is recorded once in the background (an `OfflineAudioContext`, at 32,000 samples a second) and played from the recording after that: a sound effect the first time it plays (one recording for each way `points` and `step` change how it sounds: a 9-letter word sounds like a 6-letter one, and a Slice answer gets a note for every 9 points), or before it's needed with `prepare` (a Dibs round on a phone, and every TV page as soon as it opens: built and recorded at once mid-game, a TV's browser falls behind and cuts sounds short), and a music loop as soon as `startMusic` asks for it (notes play live until the recording's ready, then it takes over from the same spot). A loop's last notes ring on over its start, as they would into the next time round. Browsers that can't record play everything note by note, as before.
- The speaker button at the bottom of a room mutes sound on that device (remembered in `localStorage`). Browsers only allow sound after a tap or key press, so nothing plays before the first one.

## Editing Think Twice puzzles

- **Change a puzzle:** edit its file in `src/games/think-twice/puzzles/`. The question, explanation and walkthrough are HTML. Only the question sentence goes in `<b>`.
- **Add a puzzle:** copy an existing file, give it a new `id`, fill in every field, then import it in `src/games/think-twice/puzzles/index.ts` and add it to the `PUZZLES` list where you want it to appear.
- **Reorder the questions:** reorder the `PUZZLES` list in `src/games/think-twice/puzzles/index.ts`. Question numbers follow that order.
- **Never change an existing puzzle's `id`.** Players' saved progress is keyed by it.

The grader reads the same puzzle files, including each puzzle's `gradingNotes`, so there's nothing else to update.

## Styling

Styles use CSS Modules: each component imports its own `Name.module.css`, and class names are scoped to that component automatically. Each page defines its colours and fonts as CSS variables on its outer element (`.page` in `Home.module.css`, `YakPack.module.css` and `ThinkTwice.module.css`), including dark mode; use those variables instead of hard-coded colours.

Think Twice's puzzle HTML uses a few plain class names (`math`, `tbl`, `cards`). Their styles are in `src/games/think-twice/components/RichText.module.css`.

### Dailies: Slice's Daily pie, Ballpark's Daily lineup, Her name's Daily roll call, Dibs' Daily and Offside's Daily lineup

Everyone gets the same puzzle each day, one try each:

- **Slice's Daily pie:** 5 categories (it was 10 before November 2026), 30 seconds per guess and 3 hearts a category. Settings in `src/games/slice/dailySettings.ts`.
- **Ballpark's Daily lineup:** 5 questions, 30 seconds each, scored out of 500 (10 questions out of 1,000 before 2026-11-24, see `dailyQuestions`). Settings in `src/games/ballpark/dailySettings.ts`. Questions come from every fixed question plus each kind of generated one (as likely as any one fixed question); a generated kind gets its own numbers for the day ("iq:" becomes "iq:130", see `concrete` in `worker/ballpark-daily.ts`).

The machinery is shared. In the browser, `src/lib/daily/`: the days, picking, percentile and curve code (`daily.ts`, tested in `daily.test.ts`), the API calls and share text (`api.ts`), the daily and past-dailies pages (`DailyPage.tsx`, each game passing its page frame, room and `DailyInfo`), their styles (`DailyPages.module.css`), and the curve and Top % pill. On the server, `worker/daily.ts` works for any game described by a `DailyGame` (`worker/slice-daily.ts`, `worker/ballpark-daily.ts`), and `worker/index.ts` serves `/api/<game>/daily…` for every game in `DAILY_GAMES`. The tables have a `game` column. Each game's room has a solo daily mode.

- **Days** roll over at midnight US Central (`DAILY_TIME_ZONE`). Days are dates like `2026-11-15`; each game's dailies are numbered from #1, the first day ever picked.
- **Picking:** a nightly scheduled run (`[triggers]` in `wrangler.toml`, 4:00 UTC, which is 10 or 11 pm Central) keeps today and the next 7 days picked for each game, in `daily`. An item used within 21 days (`REPEAT_WINDOW_DAYS`) of a day can't be picked for it. Picked days never change, so you can see (and hand-edit) the coming week in the database. If a day is somehow missing when someone opens it, it's picked on the spot.
- **Playing** happens in your own one-player room (`SliceRoom` or `BallparkRoom`), named `daily:<day>:<user>`, so reloading picks up where you left off and a daily can't be restarted. You can leave and come back any time. In Slice, leaving in the middle of a category (the Leave button) costs a heart, like running out of time; closing the page instead leaves that turn's clock running. In Ballpark, the question you leave keeps its clock, and scores 0 if it runs out. Either way, nothing more happens until you come back. A finished daily can't be played again.
- **Saving:** when the last category or question ends, the room saves the game (for its answers page), fills in your row in `daily_plays`, and adds one player at each of your scores in `daily_counts` (slot -1 is the total, 0, 1, 2… the items), all in one transaction. Results pages read only those counts, not every play, which keeps database reads small.
- **Top %:** compares you with everyone else who played that day: 100 minus the share of them you beat or tied (`topPercent`), so everyone on the same score gets the same rank and a perfect score is always Top 1%. Losing to everyone is Top 100%. The first player has nobody to compare with, so they see "First to play". The curve is drawn in the browser from the counts.
- **Past days** (Slice's Old pies, Ballpark's Past lineups): every day so far (today's included); earlier ones can be played any time and count toward that day's results, but streaks only count dailies started on their own day (`on_time`).
- Pages: each game's home card, `/<game>/daily/<day>` (play, then your results), `/slice/old-pies` and `/ballpark/past-lineups`. The answers ("See answers") are the usual `/<game>/results/<id>` page.
- **Yak Pack's home page** starts with Today's puzzles: a tile per game's daily, saying Play, Continue or Done (on a phone, a row of icons you swipe through instead, in the same order, under how many are done: ringed dashed when started, ticked when done), and a streak of days in a row with any daily finished on its day (`GET /api/daily`, `overview` in `worker/daily.ts`). A daily opened there goes back there: the link carries `FROM_HOME` in its state (`src/lib/daily/useBackToDaily.ts`), which the daily page's back link and Leave, "See answers" and the answers page's way back all keep. Opened from the game's own page, they go back to that page.
- **Before your first daily** in Slice, Ballpark or Dibs, the daily page shows How it works (the game's `intro` in its `DailyInfo`) and a Start button, so the clock doesn't start before you know the rules. After that it goes straight in: the browser remembers (`<game>:daily-intro-seen`), and anyone who's played a daily before (in the leftovers list) skips it too. Her name has its own start screen, and Offside has no clock.

The browser never gets the categories' answers: the games page's category count is worked out at build time (`vite.config.ts`), and the game sends only what's been found.

To try the nightly run locally: `npx wrangler dev --test-scheduled`, then open `http://localhost:8787/cdn-cgi/handler/scheduled`.

## The database

The site uses a Cloudflare D1 database (SQLite) named `games-db`, connected to the Worker as `env.DB` (see `[[d1_databases]]` in `wrangler.toml`). It holds:

- `users` and `sessions`: every browser gets a guest user and a session cookie (`yak_session`) on its first `GET /api/me`. The cookie holds a random token; only its SHA-256 hash is stored. Signing in with Google adds `google_sub`, `email` and `account_name` to the user (see [Signing in](#signing-in-with-google)).
- `games` and `game_players`: one row per finished game of any kind, and who played it. Shared by every game. A game played alone in a room isn't saved (Dailies are).
- `ballpark_questions` and `ballpark_guesses`: Ballpark's details for each game, saved by the room when the host finishes the game, in one transaction.
- `think_twice_progress`: not used yet.
- `daily`, `daily_plays` and `daily_counts`: daily modes, for any game (a `game` column says whose; Slice's Daily pie so far, see above).
- `her_name_named`: every woman each player has named in Her name's Name them all, once each (by Wikidata number). No row id, so each row is stored once.
- `category_votes`: likes and dislikes on Slice categories. Players can rate a category (optional) while it's being played or after it's revealed, once per category ever: the primary key (user, game, category) stops a second vote, so the first one stands. `GET /api/me/votes?type=slice` returns yours; `POST /api/votes` casts one.

To see how each category is rated:

```sh
npx wrangler d1 execute DB --remote --command "SELECT category_id, SUM(vote = 1) AS likes, SUM(vote = -1) AS dislikes FROM category_votes WHERE game_type = 'slice' GROUP BY category_id ORDER BY likes - dislikes"
```

Pages: `/ballpark/history` lists your games, and `/ballpark/results/<id>` shows one game question by question (anyone with the link can see it). Slice has the same pair: `/slice/history` and `/slice/results/<id>`, category by category. `GET /api/games/:id` answers for either kind of game, with a `gameType` field, and each results page only shows its own kind.

**Changing the tables:** never edit a migration that has already run. Add a new numbered file in `migrations/` (or run `npx wrangler d1 migrations create DB <name>`), then:

```sh
npm run db:migrate:local    # your local copy, used by npm run dev:worker
npm run db:migrate:remote   # the live database (run this before pushing code that needs the change)
```

To look inside: `npx wrangler d1 execute DB --local --command "SELECT * FROM games"` (or `--remote`), or open the SQLite file under `.wrangler/state/v3/d1/` with any SQLite viewer.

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

## Deploying

Cloudflare builds and deploys every push to `main` (it runs `npm install`, then `npx wrangler deploy`, which runs `npm run build` first). If a build fails, the site keeps the last working version; the error is in the Worker's Builds tab in the Cloudflare dashboard.

The API key must be saved in the Cloudflare dashboard as a **Secret** named `ANTHROPIC_API_KEY` (Worker → Settings → Variables and Secrets). Plain text variables are replaced on every deploy; secrets are not. So must `GOOGLE_CLIENT_SECRET`, for signing in.

To change the grading model or the rate limit, edit `MODEL` or `[ratelimits.simple]` in `wrangler.toml`.

Routing: any address that isn't a built file, like `/think-twice`, is served the app's `index.html` (the `single-page-application` setting in `wrangler.toml`), and the app shows the right page. `/api/*` and the pages listed in `run_worker_first` reach the Worker first (for link previews).

Domains: `wrangler.toml` lists yakpack.fun and www.yakpack.fun (which the Worker redirects to the bare domain). A domain must be added to the same Cloudflare account (and active) before a deploy that lists it, or the deploy fails. The Worker is called `yakpack` in Cloudflare; `name` in `wrangler.toml` must match it, or a deploy creates a new Worker.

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

## Signing in with Google

Everyone starts as a guest. Signing in (top-right of the home page) lets your games follow you to other devices and browsers. It isn't offered on a TV's own browser (spotted by its user agent, `src/lib/tvBrowser.ts`): a TV only shows rooms. It's Google's sign-in flow with PKCE, in `worker/auth.ts`:

- `GET /api/auth/google?return=/page` sends the browser to Google, with a one-time `state` and PKCE verifier kept in a short-lived cookie (`yak_signin`).
- `GET /api/auth/google/callback` checks `state`, trades the code for Google's ID token (server to server, with `GOOGLE_CLIENT_SECRET`), checks it's for this app and current, then goes back to the page (or adds `?signin=failed`).
- The first sign-in turns this browser's guest into the account, keeping its games. Signing in on another browser moves that browser's guest games into the account (the guest is marked `merged_into`, like before).
- `POST /api/auth/signout` ends the session; the browser becomes a fresh guest, and the games stay with the account.

`GOOGLE_CLIENT_ID` is in `wrangler.toml`. The secret is a Cloudflare Secret, plus `.dev.vars` locally. Without them, sign-in answers 503. The OAuth client is in Google Cloud Console (APIs & Services → Credentials), with `https://yakpack.fun/api/auth/google/callback` and `http://localhost:8787/api/auth/google/callback` as redirect URIs. `/privacy` says what's kept.

## Moving to yakpack.fun

The games used to live at zachmiller.dev/games/…. zachmiller.dev is now its own small site ([zachmillerdev/personal-website](https://github.com/zachmillerdev/personal-website)), which redirects those addresses for good (301) to the same page here (zachmiller.dev/games/ballpark?room=KQTR → yakpack.fun/ballpark?room=KQTR), so old links and bookmarks keep working. The app also sends any `/games/…` address it's opened at to the new one. Accounts didn't move: browsers are signed in per domain, so everyone started as a new guest on yakpack.fun.

## How Think Twice grading works

1. The player submits an answer. The page sends only the puzzle's `id` and the answer to `/api/grade`.
2. The Worker looks up that puzzle, asks Claude for a verdict (correct, partially correct or incorrect) and a short note, and sends them back.
3. If grading isn't available (no key, rate limit, or an API problem), the page lets the player mark their own answer. Anthropic's error reason is included in the failed response, visible in the browser's Network tab.

Answers are capped at 3,000 characters and only this game's puzzles can be graded, so the endpoint can't be used as a general-purpose Claude proxy. Each visitor is limited to 10 grades a minute.
