# Slice

Rooms, TVs, switching games and names work the same in every game: [rooms.md](rooms.md). The Daily's days, picking and Top %: [dailies.md](dailies.md).

Each category has 5 to 8 answers (`MIN_ANSWERS`, `MAX_ANSWERS`); most have 8. An answer is worth its share of the category's total, rounded to whole points so the category adds up to exactly 100 (`splitPoints` in `categories.ts`; every answer is worth at least 1). Categories marked `order: "least"` (least populous, smallest) flip the shares: each answer is weighted by 1 ÷ its value, so the smallest gets the biggest slice. That can be very lopsided (Vatican City is most of the "smallest countries" pie).

Every category has a `topic` (`TOPICS` in `categories.ts`: films at the box office, an artist's top songs, what countries produce, and so on). A game never has two categories of the same topic, with friends (`pickCategoryIds`) or in the Daily pie (its `group`), so a game has a variety. The Daily pie picks every topic as often as any other, however many categories it has, and keeps families of look-alike categories apart (`familyOf` in `worker/slice-daily.ts`: rankings of countries, states, cities, Spotify songs, films at the box office): at most one a day, and none on the 2 days after.

## Adding a category

Give it a `topic`, and add an entry to `DATA` in `src/games/slice/categories.ts`, with its answers biggest first (8 of them, unless it's a survey whose poll is too thin past 5–7, or the full list is so short that 8 would be too easy, like the planets), the number used for points (`value`), the number as shown (`valueText`) and a source. Give it a `note`, shown while it's played, only if that changes which answers count, in a few words ("City limits."). Dates go in `measure`, shown with the source under the finished pie. Never change an existing category's `id`. If two answers tie for 8th place, make them one answer that accepts either name: label it "Gimli / Legolas", and give both names as aliases (see `lotr-screen-time`). Its `valueText` is just the number. In a pick-from-a-list category, give the other picks as `altIds` instead (see `electoral-votes`). `altIds` also covers one answer that several list entries stand for, like Dallas–Fort Worth.

There are two kinds:

- **Pick from a list** (`list: "country"` and so on): each answer's `id` comes from that list in `lists.ts`. Players get suggestions as they type, so lists should include plenty of wrong answers, or the suggestions would give the right ones away.
- **Free typing** (no `list`): players type anything. `match.ts` ignores capitals, accents, punctuation, spacing, a missing or extra "the" anywhere ("Love Way You Lie"), "u" for "you", "Mt"/"Mount" and company suffixes like "Inc."; forgives 1 typo in names of 5–8 letters and 2 in longer ones, but none in names under 5 letters ("Stay" isn't "Stan"), and never a different number ("GTA IV" isn't "GTA V"), though Roman and Arabic numerals are the same ("GTA 5" is "GTA V"); and accepts a lone last word that belongs to just one answer ("Bonds", "Superior"). Anything else has to be listed in the answer's `aliases` ("NYC", "The Rock"), including short forms that are right in context ("Sports" for Wii Sports); a similar name that's a different thing goes in its `not` list. Set `noShortcuts: true` if last words are ambiguous (the Kardashians), `exactSpelling: true` where spelling variants are different answers (first names: Sophie isn't Sophia), and `people: true` if the answers are people.

## Sets

A set has nothing to rank ("Countries that border Turkey", "Henry VIII's wives"): it's the full list of 5 to 8 answers, all worth the same. Leave out `measure`, and each answer's `value` and `valueText`; the points still add up to 100, so 8 answers are worth 13 or 12. Give it the topic it fits best. Type it freely when the pick list's suggestions would give it away, like states that start with M.

## Survey categories

These ("Survey says: …", ids starting `survey-`) are Family Feud–style: the answers are what people picked as their single favorite in a published poll (YouGov, Gallup), and `value` is the share who picked each. Only use polls that publish the full breakdown, not just the top 3. Stop where the tail gets too thin or too tied (at least 5 answers), and set `noShortcuts: true`, since lone last words ("chip", "Jack") are ambiguous.

## How a game runs

In `worker/slice-room.ts`:

- The host picks 5, 10 or 15 categories (options above the number of categories that exist are greyed out), the lives each player starts every category with (1, 2 or 3; default 3) and the time per turn: 30, 45 or 60 seconds, or unlimited.
- The game starts with a 3-2-1 countdown showing the first category (`COUNTDOWN_SECONDS`, `startsAt` in the room; not in a daily pie). Guesses before it ends are ignored, and the first turn's clock starts after it.
- Someone who joins mid-game goes last in the current category's turn order, with full lives.
- Players take turns naming one answer. A right answer scores its points; a wrong one, or running out of time, costs a life. Naming an answer that's already been found, or a wrong answer someone already tried, costs nothing: they're told so and keep their turn.
- While a category's being played, phones leave out the scoreboard, so it fits on the screen: everyone's points show on the standings after it ([rooms.md](rooms.md#after-a-round)).
- While a category's being played, the newest answer is first in the list, so a phone's keyboard doesn't cover it. Once it's over, the list is biggest first. The TV adds new answers at the bottom.
- **Race** (the lobby's Mode, `settings.mode: "race"`; never the Daily pie): no turns. Everyone with lives left guesses at once, and the first to name an answer gets it (`turn` is always null). The host picks a clock for the whole category instead of per turn (45s, 90s or 2m, `raceTimer`), and every category starts with the 3-2-1 countdown, so everyone starts together. A wrong answer costs a life; naming one someone already got ("Bob got Texas first.") or a wrong answer someone already tried costs nothing. The guess box stays open (with a phone's keyboard) between guesses. A category ends when every answer is found, the clock runs out, or nobody still playing has a life left (someone who's only dropped out still counts, so a refresh doesn't end it). If everyone drops out, the clock stops and starts again with the time it had left (`pausedLeft`).
- A player with no lives left sits out the rest of the category (their turns are skipped). A category ends when all its answers are found or nobody has a life left, and then shows every answer. Everyone's lives are refilled for the next category. The first category's turn order is random; after that, the lowest total goes first, with ties in random order.
- During a category, the host can skip it with the New category button next to the category count (one tap, no confirmation). It's swapped for a random category this game hasn't used or skipped, points already found in it are taken back, and the turn order starts over. Everyone sees which category was skipped until the first guess in the new one.
- Disconnected players keep their place and lives and are skipped. With unlimited time, if someone drops out on their turn, they're skipped after 20 seconds (that doesn't cost a life). If the only players with lives left have dropped out, the others wait 20 seconds for them, then the category ends. If everyone drops out, the game pauses, with no clock running, until someone comes back.

## The scenery

On a computer, a pie cooling on a windowsill is behind every page (`components/Windowsill.tsx`, in the shared `lib/ui/Scenery.tsx`; [adding-a-game.md](adding-a-game.md) has its rules).

## On a TV

The TV shows each category's pie, answers, whose turn it is and the scoreboard; phones leave those to it. Slice's music (`sunnyHop`) plays there the whole time apart from the 3-2-1 countdown, turned down for 3 seconds as a category or the game ends, so its sound stands out.

## Saved games

A game is saved as soon as its last category ends (before the host taps "See final results"), to `games` and `game_players` with `game_type = 'slice'`; the categories, their answers as played, who found each answer (by name) and each player's slice color are in the `settings` JSON, so later changes to a category don't change old results. Games saved before December 2026 have no copy of the answers: the results page uses `categories.ts`, with `EARLIER` in `retired.ts` for categories changed since. Never delete a category that's been played: move it to `RETIRED` in `retired.ts`, so old Daily pies that have it can still be played.

## Tests

`match.test.ts`: how typed guesses are matched (capitals and punctuation, a missing "the", typos by length, numbers, last names, names marked as a different thing).

`categories.test.ts`: every category's data and what counts in it, from `categories.expectations.ts`: per category, guesses that must count (including what's right in context: "Sports" is Wii Sports among Wii games) and guesses that must not ("Zelda" when two Zelda games are on the list). For pick-list categories (`PICK_EXPECTATIONS`), list options that must not count: the real answers just below the top 8 and common wrong guesses (at least 3), plus tied answers that must. **Every new category needs an entry here**, or the tests fail. When a guess that's right in context isn't accepted, add it to the answer's `aliases`; when the matching accepts a different thing with a similar name ("Disneyland Paris" for Disneyland), add it to the answer's `not`. Then add both to `categories.expectations.ts`.
