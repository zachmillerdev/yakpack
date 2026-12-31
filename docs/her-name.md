# Her name

Type as many women as you can. The women are everyone Wikidata records as a woman (female, a trans woman, an intersex woman and the like) with a Wikipedia article in at least 10 languages (about 72,000), about 7,500 more who belong to the categories read from Wikipedia's lists (below), plus a few people added or left out by hand in `scripts/her-name/people.mjs` where Wikidata's record misses or is wrong, in `src/games/her-name/data/women.json`. It's big (several MB), so the browser fetches it only when the game opens, and matches names itself: accents, punctuation and small typos are fine, other names count ("Queen Bey"), and so does first plus last name of a longer one ("Ruth Ginsburg"), but a lone surname never does, nor a lone first name that's a better-known woman's ("Hillary" isn't Hillary Scott). The Worker never loads the list.

## Fame

The list is sorted by how well known she is, so a woman's place in it is her fame rank: 70% Claude's rating (1 to 10) of how readily an American adult thinks of her, 30% her English Wikipedia article's views on a typical day last month (the median day, so a short news spike counts for little) (`scripts/her-name/fame.mjs`). Views alone say who people look up this month, not who comes to mind: more people read about the star of a new show than Michelle Obama. The 10,000 most read are rated; the rest go by views. Displayed names are the English Wikipedia article titles (without "Murder of" and the like). The tiers (`TIERS` in `settings.ts`), with the same points as Wildcard's: the top 300 are household names (10), to 1,500 familiar (20), to 6,000 under the radar (35), to 20,000 deep cuts (60), the rest hidden gems (100). On the Name them all list, only under-the-radar names and rarer get a badge; the rest show the order you named them. The share text is two lines: "Her name #12 · 235 points · Top 12%", then each round's tier, with 🤍 🩷 ❤️ ❤️‍🔥 💎, and ⬛ for no answer.

### Points of their own

Twenty-eight categories grade their answers for the question instead: the first Harry Potter actress people think of is worth 10, however famous she is, and one only fans know 100. They're Grammy winners, Rappers, three about names (Last name is a job, A place or A color in her name) and most of the ones read from Wikipedia's lists (Been in a Marvel movie, Been on Sesame Street): `GRADED` in `scripts/her-name/grade.mjs`. The other lists (Billionaires, Been in a girl group) go by fame, which fits them already. Claude rates how readily each of a category's best-known women comes to mind as an answer to it (`grades.json`), the rest follow by fame, and the points are shared out down that order: the first 6% score 10 (4 women at least, 25 at most), up to 18% score 20 (8 to 100), up to 40% score 35 (350), up to 70% score 60 (1,200), and the rest 100. `women.json` has them in `grades`, a digit for each member, and `tierIn` in `women.ts` reads them. Your results show the points saved when you played, so a rebuild never changes them. After a round, the level is named ("household name") only when it's also her own fame's.

After a round, the badge climbs a level at a time from +10 and stops at hers (`Reveal.tsx`), about 2.6 seconds for a 100. Until it stops, the top bar's heart and your points don't show it, and Next round works all along.

Your answers (the results page) has every woman who counted in each round, by points and then A to Z, in a sheet with a search (`AllAnswers.tsx`). They're by today's grades, so for an old roll call she can be under other points than she scored. A shared link shows them only once you've played that day.

## Daily roll call

5 rounds a day, 30 seconds each, each a category from `categories.ts`. Name one woman in it: the first who counts is your answer, and a wrong guess costs nothing. Give up ends a round early ("No answer", not "Time's up!"). The round asks for one woman ("Name a woman who is: A scientist"), so a category whose title is plural has a `one`. It has a `note` only when a sensible guess would be turned down without it. Categories in the same `group` (Singers, Pop singers) never share a day, and one can come back after 16 days (`repeatWindow`: 5 a day from about 110). It's a daily like the others ([dailies.md](dailies.md): the same tables, Top %, streaks), but it isn't played in a room: the browser runs the rounds, then `POST /api/her-name/daily/:day/finish` saves each round's points and the woman named (`worker/her-name.ts`). A round in progress is kept in the browser, so a reload carries on. After each round: her tier and points. The home card shows a stack of blank "Hello, my name is" tags until you've played, then fills them in with the three least famous women you named (picked when the roll call ends and kept in the browser for the day; on another device, looked up once from the saved game).

Up to December 30, 2026, a day had 3 rounds of 2 minutes and you named as many women as you could, for 1 to 5 points each. Those days still have 3 rounds, and were scored again by each round's best answer; the others named are still saved, and listed under it.

## With friends

Up to 8 players in a room ([rooms.md](rooms.md)), with 5, 10 or 15 rounds of 30, 45 or 60 seconds. Everyone names one woman for the category in secret: the first who counts is locked in, a wrong guess costs nothing, and two players naming the same woman both score. The round ends when everyone's in or time's up. The lobby says that less famous is better, under the game's name, since whoever came by a link hasn't seen the game's own page. `worker/her-name-room.ts` runs it, and `protocol.ts` has the messages. As in Wildcard, the Worker never loads the list: each browser judges its own answers and sends the first who counts with her points, and nobody else is sent them until the reveal.

**Categories** (`roomCategories`): what the players haven't seen lately, in this room, another or the Daily (each browser keeps its own list, `lib/seen.ts`). Never one twice or two first letters, and none from the same `group` while there's a choice.

**The reveal is the standings too:** a garden (`RoomGarden.tsx`), where each player's flower is as tall as their points. It opens as it stood before the round, then the flowers grow by what each player scored, fewest points first and the same woman together (`lib/reveal.ts`), and move into their new order. In a list on a phone, side by side on wider screens and the TV. A flower's height is out of the leader's points before the round plus 100, so the scale gives nothing away. On a TV the garden is there all along, with a ✓ over each flower whose player has answered, and phones wait for it.

After the last round: the winner, the final points and the three best answers. A game with two players or more is saved like the others' (`games`, with `mode: "friends"` in its settings), at `/her-name/results/:id`.

## Name them all

No timer. The home card says what it is until you've named someone, then how your list compares with every player's (`lib/standing.ts`): "You've named more women than 92% of players", or your place ("You're #2 of 3 players") in the bottom half or with fewer than 10 players, and how many names to pass the next one. Under it, and on the page itself, a garden (`Garden.tsx`, `lib/garden.ts`) has a flower for each player, taller the more they've named: pink for the ones you've passed, lilac for the ones ahead, yours bright and growing as you type. Past 16 other players, it's an even sample of them. Most of the other lists are made up (`botLists` in `worker/bots.ts`), and always the same ones: 412, half of them under about 10 names and a few in the hundreds. The server sends only how long the other lists are (a minute old at most). Your list is the `her_name_named` table (one row per woman), saved in batches as you type and moved to your account when you sign in.

## The scenery

On a computer, low clouds, a shade pinker than the page, are behind every page (`components/Sky.tsx`, in the shared `lib/ui/Scenery.tsx`; [adding-a-game.md](adding-a-game.md) has its rules).

## Music

The roll call and Name them all play Barrio Bloom (see [sound.md](sound.md)), with the speaker button at the top.

## Updating the list

Run `node scripts/her-name/build.mjs` (about half an hour from scratch: it streams last month's page views file from Wikimedia, about 6 GB). Downloads are cached in `scripts/her-name/.cache/` (git-ignored); delete it for a fresh pull. When new views bring in women with no rating yet, it says so: `node scripts/her-name/rate.mjs` says how many and what Claude would cost, and with `--pay` adds them to `known.json` (they go by views until then); build again after. Then run the tests, which check the real list (`data.test.ts`).

## Adding a category

Add it to `categories.ts` and its Wikidata query to `scripts/her-name/queries.mjs` (or, for one worked out from the list itself, like a birth decade, a first-name letter or a mix of two categories, its rule to `derived.mjs`), rebuild, and check its count is sensible (over 1,000 where possible). Where Wikidata can't answer (who's been on Sesame Street), read it from Wikipedia: add a source to `scripts/her-name/lists.mjs`, which reads list pages, categories and the casts in film articles, keeps the women and saves them in `lists.json`. `WHY="Zendaya" node scripts/her-name/lists.mjs horror` says which films put her there, and `LIST_FIXES` in `people.mjs` corrects it by hand. Women too few Wikipedias cover are added to the main list. To give a category points of its own, add it to `GRADED` in `grade.mjs`, build, run `node scripts/her-name/grade.mjs --pay` (it says the cost first without `--pay`; about $0.80 for all of them) and build again.

The first-name letters are one item in the Daily, a different letter each time, about once a week (`repeatWindow` and `weight` in `worker/her-name-daily.ts`).
