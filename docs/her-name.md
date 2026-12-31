# Her name

Type as many women as you can. The women are everyone Wikidata records as a woman (female, a trans woman, an intersex woman and the like) with a Wikipedia article in at least 10 languages (about 72,000), plus a few people added or left out by hand in `scripts/her-name/people.mjs` where Wikidata's record misses or is wrong, in `src/games/her-name/data/women.json`. It's big (several MB), so the browser fetches it only when the game opens, and matches names itself: accents, punctuation and small typos are fine, other names count ("Queen Bey"), and so does first plus last name of a longer one ("Ruth Ginsburg"), but a lone surname never does. The Worker never loads the list.

## Fame

The list is sorted by how well known she is, so a woman's place in it is her fame rank: 70% Claude's rating (1 to 10) of how readily an American adult thinks of her, 30% her English Wikipedia article's views on a typical day last month (the median day, so a short news spike counts for little) (`scripts/her-name/fame.mjs`). Views alone say who people look up this month, not who comes to mind: more people read about the star of a new show than Michelle Obama. The 10,000 most read are rated; the rest go by views. Displayed names are the English Wikipedia article titles. The tiers (`TIERS` in `settings.ts`): the top 300 are household names (+1), the next 1,200 familiar (+2), the next 4,500 under the radar (+3), the rest deep cuts (+5). On the Name them all list, only under-the-radar names and deep cuts get a badge; the rest show the order you named them. The share text is two lines: "Her name #12 · 79 points · Top 12%", then how many of each tier you named in all, with 🤍 🩷 ❤️ ❤️‍🔥.

## Daily roll call

3 rounds a day, 2 minutes each (Give up ends a round early: "Round over", not "Time's up!"), each a category from `categories.ts`. Categories in the same `group` (Singers, Pop singers) never share a day. It's a daily like the others ([dailies.md](dailies.md): the same tables, Top %, streaks), but there's no room: the browser runs the rounds, then `POST /api/her-name/daily/:day/finish` saves each round's points and the women named (`worker/her-name.ts`). A round in progress is kept in the browser, so a reload carries on. After each round: the best-known women in the category you didn't name. The home card shows a stack of blank "Hello, my name is" tags until you've played, then fills them in with the three least famous women you named (picked when the roll call ends and kept in the browser for the day; on another device, looked up once from the saved game).

## Name them all

No timer, 1 point each. Your list is the `her_name_named` table (one row per woman), saved in batches as you type and moved to your account when you sign in.

## The scenery

On a computer, low clouds, a shade pinker than the page, are behind every page (`components/Sky.tsx`, in the shared `lib/ui/Scenery.tsx`; [adding-a-game.md](adding-a-game.md) has its rules).

## Music

Both modes play Barrio Bloom (see [sound.md](sound.md)), with the speaker button at the top.

## Updating the list

Run `node scripts/her-name/build.mjs` (about half an hour from scratch: it streams last month's page views file from Wikimedia, about 6 GB). Downloads are cached in `scripts/her-name/.cache/` (git-ignored); delete it for a fresh pull. When new views bring in women with no rating yet, it says so: `node scripts/her-name/rate.mjs` says how many and what Claude would cost, and with `--pay` adds them to `known.json` (they go by views until then); build again after. Then run the tests, which check the real list (`data.test.ts`).

## Adding a category

Add it to `categories.ts` and its Wikidata query to `scripts/her-name/queries.mjs` (or, for one worked out from the list itself, like a birth decade, a first-name letter or a mix of two categories, its rule to `derived.mjs`), rebuild, and check its count is sensible (over 1,000 where possible). The first-name letters are one item in the Daily, a different letter each time it comes up.
