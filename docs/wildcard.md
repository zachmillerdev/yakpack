# Wildcard

Rooms, TVs, switching games and names work the same in every game: [rooms.md](rooms.md). The Daily's days, picking and Top %: [dailies.md](dailies.md).

Name one animal that fits each category (a round asks "Name a songbird", from `promptOf` in `categories.ts`; lists and results show the title, "Songbird"); the less known it is, the more it scores. Tiers go by the animal's fame, a score of 1,000 to 10,000 (`TIERS` in `src/games/wildcard/settings.ts`): Famous 7,500+ (10), Common 5,500+ (20), Rare 3,000+ (35), Exotic 1,250+ (60), Wildcard under that (100). Fame is half Claude's rating of how readily people think of the animal, a quarter its English Wikipedia views and a quarter how often books use its name (`scripts/wildcard/fame.mjs`): views alone say what people look up, not what comes to mind (more read about binturongs than ants). Breeds, and animals read under 40 times a day, go by views alone. Breed categories have their own cutoffs (`tiers` in `categories.json`), and so does any other category with fewer than 3 Famous or 8 Famous or Common answers: its best-known animals move up (`MIN_FAMOUS` and `MIN_EASY` in `scripts/wildcard/categories.mjs`). A wrong guess costs nothing: keep trying until time's up.

## Matching

In `animals.ts`, in the browser like Her name: the list (`data/animals.json`, about 94,000 animals) is fetched when a round starts (in a room, from the lobby) and indexed a little at a time (`src/lib/inPieces.ts`), so the page doesn't freeze. A name is looked up as written, then by its Latin name, then as a plural, then with typos (none under 5 letters, 1 under 9, else 2; a typo tie goes to the most-read only if it has 10× the next one's views, otherwise "Not sure which animal"). An English word that isn't an animal name never counts as a typo ("stallion" isn't Stellion, a lizard), except the misspellings in `TYPO_WORDS` (`scripts/wildcard/animals.mjs`). A subspecies counts as its species when the species fits ("Bengal tiger" is Tiger). Classes and wider ("Bird") never count. Every rule, with examples: [wildcard-matching.md](wildcard-matching.md).

## Daily hand

5 rounds, 30 seconds each, one per slot in order: an animal group, a place, a trait or conservation status, a name rule (letters are one item, a new letter each time), and a wild slot (prehistoric, breeds, mixes). Picked by `worker/wildcard-daily.ts`: no category within 21 days, never two of one `group` in a day. The browser plays it and keeps progress in `localStorage`; `POST /api/wildcard/daily/:day/finish` saves each round's category, animal and points (`worker/wildcard.ts`). The share text is "Wildcard #12 · 235 points · Top 8%" and a square per round: ⬜ 🟦 🟪 🟥 🃏, ⬛ for no answer.

Its results' See answers (`pages/Answers.tsx`, `/wildcard/daily/:day/answers`) lists every answer to each category by tier, A to Z, with a search (`answersIn` in `animals.ts`: as `topIn`, all of them).

## With friends

A room of up to 8 (`worker/wildcard-room.ts`). The host picks 5, 10 or 15 rounds and 30, 45 or 60 seconds (or no limit). Categories follow the Daily's five slots in turn, the ones the players have seen least recently first (`roomCategories`): this room's, plus what each phone has played lately anywhere, which it keeps (`lib/seen.ts`) and sends on joining.

Alike categories are one pick, then one of them: the letters, the colour words, and four kinds of place (`familyOf`). The Daily has a colour word once a week at most.

Each phone judges its own guesses (the animal list is only in the browser) and sends the first that counts; answers stay hidden, only who's in shows, until everyone's in or time's up.

The reveal flips the cards, no answers first, then lowest points up, the same animal together; each one's points dropping into its player's total under it. Then the host goes straight on to the next round. If everyone else has left, there's no table of who's in. On a TV (`/tv`), the TV plays the reveal, then shows the standings with everyone's answer, and phones wait for it. Finished games with two or more players are saved; `/wildcard/results/:id` shows every round's answers.

## The jungle

- It's behind every screen (`components/Jungle.tsx`), on phones and on a TV (`TvStage`'s `backdrop`): leaves along the bottom, fireflies, and eyes that blink in the dark. Not on a Daily's answers, which are long lists straight on the felt. On a computer it's lower, and the eyes and the brightest leaves are at the sides, clear of the buttons.
- Only ever eyes: an animal you could name would be an answer.
- When a wildcard turns face up, on the screen showing the cards, the leaves rustle and every eye opens (`wakeJungle` in `lib/wake.ts`, beside the fanfare).
- Text straight on the felt near the bottom needs a solid background, to be read over it: the room's code and buttons, "Waiting for…", and the line at the bottom of a TV.
- Only transforms and opacity are animated, as old TVs run this too. With reduced motion it's still, and doesn't wake.

## Categories

There are 351, in `data/categories.json`: groups, places, traits, conservation status, name rules, letters, prehistoric, breeds and mixes.

Places are 77 countries people can picture (`PLACES` in `scripts/wildcard/categories.mjs`), each with "Found in…", at most one narrower kind, two-country pairs and "Endangered animal found in…". Pets and farm animals (`EVERYWHERE` in `scripts/wildcard/animals.mjs`) count in every place but Antarctica, always as Famous, and never help a place over the bar.

## Rebuilding the data

Run `node scripts/wildcard/build.mjs` (see its header: a few hours from an empty cache, mostly GBIF; minutes from a full one). It needs the AVONET and BirdLife download (`ELEDATA`). When new views bring in animals with no rating yet, `node scripts/wildcard/rate.mjs` says how many and what Claude would cost; with `--pay` it adds them to `known.json`, then build again. Then run the tests (`data.test.ts`). A category already in the game that falls below the bar after a rebuild stays, `retired`, so saved games and Daily lineups still work; it's never picked again.

**One missing answer** needs no rebuild. Add the animal to a country (`EXTRA_PLACES_BY_ANIMAL` in `scripts/wildcard/animals.mjs`) or a trait (`TRAIT_FIXES` in `trait-fixes.mjs`), then run `node scripts/wildcard/patch.mjs`, which needs no downloads. It also adds what follows from that (its group's word, endangered and mammal rounds), and a word's other meanings (`ALSO` in `animals.mjs`). It only adds: taking an answer out, or changing what a round is about, needs a rebuild. `patch.test.mjs` fails if the lists have an answer the data doesn't.

**Licences:** credit BirdLife and AVONET at the bottom of How to play (the ? button, `HelpSheet` in `Wildcard.tsx`), and keep the site free of ads and payments while it uses BirdLife's maps.
