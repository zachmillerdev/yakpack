# Ballpark

Rooms, TVs, switching games and names work the same in every game: [rooms.md](rooms.md). The Daily's days, picking and Top %: [dailies.md](dailies.md).

## Questions

Every question is in `src/games/ballpark/questions.ts`: the prompt, the answer used for scoring, the answer as shown, the unit, an explanation and a source. Questions with a unit other than a percent or a count should say the unit in the prompt ("in dollars", "in kilometers"). Never change an existing question's `id`. To take a question out of the game once it's been pushed, mark it `retired: true` instead of deleting it: a Daily may already have it scheduled, and old games show it.

## Scoring

Scoring (`src/games/ballpark/scoring.ts`) is 100 for an exact answer, about 90 for 25% off, 50 for a factor of 2 off, and close to 0 for a factor of 4. Percentages are compared in a way that also respects how close they are to 0% or 100%. Years (unit `year`) are compared by how long ago they were, so 10 years off is a big miss for 1969 but a good guess for 1096; being off by 20% of the time since the event scores 50. Only a spot-on guess scores 100: within 1.5% of the answer (enough for rounding, like 2.2 for 2.205), or exactly right for years and places in a sequence; anything else tops out at 99. A question whose answer most people roughly know (UN members, grams in an ounce) sets a `spread` to score more strictly: `1.1` makes 10% off score 50, `1.25` makes 25% off score 50. The browser and the room server share the same code.

## The reveal

When a question's answer is revealed, your guess plays out as an at-bat (`atBat.ts`, drawn by `AtBatField.tsx`). It's only for show; points are still the score. No guess in time, or a guess worth 0 points, is a strikeout (K); any other guess gets on base: a single for 1–49 points, a double for 50–89, a triple for 90–99, and a home run for 100, which lands in the bleachers behind the fence and stays there (with the "Home run!" celebration). Your ball flies first, to the crack of the bat, with your guess by the plate; the answer, the call ("Double!", over the field), how far off you were ("Too low by 38%") and your points wait until it lands. The field has no labels, and an empty one waits under the guess box while you answer. Everyone's guesses and points come next, on the standings ([rooms.md](rooms.md#after-a-round)), with each player's at-bat as a tag; there are none playing alone. With reduced motion turned on, it all shows at once.

## The scenery

On a computer, the ballpark across town at night, low and dim, is behind every page, at the left, clear of the buttons (`components/Town.tsx`, in the shared `lib/ui/Scenery.tsx`; [adding-a-game.md](adding-a-game.md) has its rules). There's no field in it: the at-bats are played on one, seen from the side.

## Generated questions

Some questions are generated fresh for each game, with random numbers (`generated.ts`). Each kind comes up as often as any one fixed question (with 561 fixed questions and 8 kinds, about 1 in 569 each), independently for every question, so a game can have none of a kind, or several:

- "Name a country whose population is closest to X million". X comes from a real country's population rounded to a nice number, so there's always a good answer. The populations are in `src/lib/data/countries.ts`, from the World Bank's 2025 estimates.
- "Who was the Xth president of the United States?" Picking a president 3 places away scores 50. The list is in `src/lib/data/presidents.ts`; add each new president there.
- "How many native speakers does Italian have?", for one of the well-known languages in `languages.ts` (`ASKED_LANGUAGES`; Ethnologue's figures). It replaced "What language has closest to X million native speakers?", which is never picked now but still works in games already played and Dailies already scheduled.
- "What is the top speed of a cheetah, in miles per hour?", for one of the 100 animals in `animals.ts`. Each animal names its source.
- "In what year did … come out?", for one of the 100 movies and songs in `releases.ts`.
- Formula questions (`formulas.ts`): IQ and height percentages (from the bell curve), and how far each planet would be if the Sun were a basketball. Their numbers are picked at random, and the answers are calculated.

The country and president questions (and the old language ones) are answered by picking from a list with suggestions (`pickers.ts`; the matching is `src/lib/pick.ts` and the box `src/lib/ui/OptionPicker.tsx`, which Slice and Offside use too). The pick is turned into a number (a population, or a president's place in order) and scored like a typed guess.

## Rooms

- A question has no scoreboard, so it fits on the screen. Once you've locked in, you see who everyone's waiting on, and the standings after the reveal have everyone's guess and points. The last question's are on the final standings.
- A question ends when everyone has answered or when the timer runs out. With no time limit, the host can remove a player who's stopped answering.
- After a game, once everyone's tapped Play again, the next one starts with the same settings; the host's Change settings goes back to the lobby.
- **On a TV** (`components/Tv.tsx`): the TV shows each question big, its clock and who's locked in (never what they guessed), then the reveal as a stadium scoreboard: "? ? ?" for a moment (`LIGHT_UP_MS`), then the answer lights up over everyone's guess, hit, points and total, ranked by total, with why that's the answer and its source along the bottom (phones leave those out). Then the final standings. It plays the room's sounds (someone joining, a question starting, the answer lighting up, with a home run's fanfare if anyone hit one, the last 5 seconds' ticks while anyone's still to lock in, and the winner); phones play only their own (locking in, their at-bat, how they finished). No music. Phones show your at-bat, the answer and what you scored.
