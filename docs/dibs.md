# Dibs

Rooms, TVs, switching games and names work the same in every game: [rooms.md](rooms.md). The Daily's days, picking and Top %: [dailies.md](dailies.md).

Find words by tracing neighboring letters (diagonals too) in a grid: drag across them, tap them one at a time (tap the last one again to send), or type on a keyboard and press Enter. Words need 3+ letters. Points: 1 for 3 letters, 2 for 4, 3 for 5 and so on (`pointsFor` in `settings.ts`).

## Themes

Each grid has one of 26 themes (`themes.ts`); its words score double. The lists are generous on purpose: any word a player would reasonably connect with the theme counts (a lion is nature too), and a theme can include another's words (`includes`: Nature includes Animals) (a 5-letter theme word is 6). Each grid also hides a common 8–9 letter word worth 20 (players see it as "the best word"; the code calls it the hidden word), revealed at the end with who found it.

## Daily

One 5×5 grid for everyone, 2 minutes. A theme isn't used again within 10 days (`repeatWindow`), then one of its grids is picked (`worker/dibs-daily.ts`).

There's no room: the browser plays it and keeps your words in `localStorage` (a reload carries on, with the clock still running), then `POST /api/dibs/daily/:day/finish` sends the words; the server keeps only words really in the grid and works out the points itself (`worker/dibs.ts`).

Results show the hidden word and the 5 best theme words you missed. The share text is "Dibs #12 · 31 points · Top 18%", then the word count and whether you found the hidden word.

## Play with friends

Rooms of up to 8 (`DibsRoom`). The host picks a mode, 5×5 or 6×6, and 1, 2 or 3 minutes. Everyone plays the same grid at once.

In **Dibs** (the usual mode), the first to send a word claims it ("calls dibs"), and nobody else can score it.

In **Share**, everyone who finds a word scores it (a claim's `also` lists everyone after the first), and when the round ends, a word only one player found scores double (`RARE_TIMES`; not the hidden word, worth plenty already) and is marked `rare`: the reveal says "Only Ann ×2", and the standings show each player's words and rare words. The room handles one message at a time, so the first to arrive wins. Nobody sees points or anyone's words during the round; trying a word someone already took says "Too slow! Ann called dibs on TIDE".

When the clock runs out, a reveal (`Reveal.tsx`) traces every word on the grid again, lowest points first, in the color of whoever called dibs, adding to their score; every word gets the same time, 0.5 to 1.2 seconds (about 24 seconds in all, longer for very big games), the hidden word comes last. The host has Faster (once: the rest plays twice as fast, `speedReveal`) and Skip (to the end, `skipReveal`), for everyone, TV included. It plays once per round in a tab. Then (`Over.tsx`): the standings and Play again, beside the grid with the hidden word traced and who found it, and the 5 best theme words nobody claimed. On a desktop, 8 players fit on one screen.

"Play again" deals a new grid with a theme not used in the room's last 6 games. The home page's "Your games" card shows how many games with friends you've played and your 1st, 2nd and 3rd places (`GET /api/dibs/stats`; games you played alone don't count, and a tie counts as the shared place). It's hidden until you've played one.

## On a TV

Phones keep their own grid. The TV (`components/Tv.tsx`) shows the round's countdown, grid, theme and clock, and how many words each player has called (never which: they still wait for the reveal), then plays the reveal and shows the standings.

It plays the room's music (`musicBox`, all the time apart from the 3-2-1 countdown, and quieter during the reveal, with `setMusicLevel`) and the shared sounds (the countdown, "Time's up!", the reveal); phones play only their own words' sounds, and during the reveal they say to watch the TV until it's done: the TV tells the room when it has finished (`revealDone`), so every phone shows the standings with it. (A TV's browser runs behind, so phones don't go by the clock; if the TV never says, they move on 5 seconds after it should have finished, `revealMs` in `Reveal.tsx`.)

## Words

ENABLE (a public-domain word list, about 168,000 words of 3–15 letters) minus `scripts/dibs/blocked.txt` (slurs and words about sexual violence; swear words count) and their plurals and endings. After editing it, `node scripts/dibs/build.mjs --words-only` rebuilds just the word list, keeping the grids. Only the Worker loads it (`data/words.ts`, about 1.8 MB); the browser gets each grid's word list from the server. The "missed" lists show theme words only, since ENABLE has many obscure words.

## Grids

200 pre-made per theme per size (10,400). Each hides its long word along a path, has a few short theme words laid in, and is filled with letters weighted toward the theme. A grid is kept only if its hidden word is the longest word in it (nothing else as long), no blocked word can be traced in it, and it has enough words (5×5: 10+ theme words, 60+ words; 6×6: 14+ and 100+). Grids are stored as `"LETTERS:hidden"` and named by size, theme and index (`5-food-12`), which is what games save.

## Rebuilding the data

Run `node scripts/dibs/build.mjs`. After changing a theme, `node scripts/dibs/build.mjs --themes-only` rebuilds just the word and theme lists, keeping the grids (delete that theme's `theme-<id>-*.json` in the cache first, so Claude is asked again).

After adding a rule for grids, `--fix-grids` rebuilds only the grids that break it, each in its own place, and keeps the rest (and any listed in its `KEEP`, like a Daily already played). It downloads ENABLE once, and asks Claude (`ANTHROPIC_API_KEY` from `.dev.vars`) for each theme's words and hidden words, keeping only real words in the list. Both are cached in `scripts/dibs/.cache/` (git-ignored), so a rerun is free; delete a theme's files there to ask again. The game never calls Claude.

A rebuild makes new grids, so games saved before it would show different letters. **It's live, so don't do a full rebuild:** use `--words-only`, `--themes-only` or `--fix-grids`.
