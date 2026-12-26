# Think Twice

Classic brain teasers, played alone, graded by Claude.

## Editing puzzles

- **Change a puzzle:** edit its file in `src/games/think-twice/puzzles/`. The question, explanation and walkthrough are HTML. Only the question sentence goes in `<b>`.
- **Add a puzzle:** copy an existing file, give it a new `id`, fill in every field, then import it in `src/games/think-twice/puzzles/index.ts` and add it to the `PUZZLES` list where you want it to appear.
- **Reorder the questions:** reorder the `PUZZLES` list in `src/games/think-twice/puzzles/index.ts`. Question numbers follow that order.
- **Never change an existing puzzle's `id`.** Players' saved progress is keyed by it.

The grader reads the same puzzle files, including each puzzle's `gradingNotes`, so there's nothing else to update.

The puzzle HTML uses a few plain class names (`math`, `tbl`, `cards`). Their styles are in `components/RichText.module.css`.

## Grading

1. The player submits an answer. The page sends only the puzzle's `id` and the answer to `/api/grade`.
2. The Worker (`worker/grade.ts`) looks up that puzzle, asks Claude for a verdict (correct, partially correct or incorrect) and a short note, and sends them back.
3. If grading isn't available (no key, rate limit, or an API problem), the page lets the player mark their own answer. Anthropic's error reason is included in the failed response, visible in the browser's Network tab.

Answers are capped at 3,000 characters and only this game's puzzles can be graded, so the endpoint can't be used as a general-purpose Claude proxy. Each visitor is limited to 10 grades a minute, and the whole site to 500 a day (`MAX_GRADES_A_DAY` in `worker/grade.ts`, counted in the `grade_counts` table); past that, players mark their own.
