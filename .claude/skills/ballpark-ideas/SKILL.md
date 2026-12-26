---
name: ballpark-ideas
description: Brainstorm new Ballpark questions for Zach to pick from, then build the ones he picks. Use when he asks for new Ballpark question ideas (e.g. "/ballpark-ideas", "/ballpark-ideas sports", "brainstorm more ballpark questions") or picks numbers from a list this skill gave.
---

# Ballpark question ideas

Two phases: **suggest** (a checked, numbered list, then stop and wait), and **build** (only the numbers Zach picks).
`docs/ballpark.md` always applies; this adds the routine around it.

## What makes a good question

- **Ballpark-able without knowing it.** Most questions should be ones you can reasonably guess from everyday sense,
  even if you've never seen the number: how big, how many, how long, how often. "How many hairs are on your head?"
  works; nobody knows, but everyone can reason their way to the right order of magnitude.
- **No mental math.** The vast majority shouldn't need working out (compound interest, doubling 30 times, odds
  multiplied out, unit arithmetic like minutes in a week). Asking the result of a sum tests arithmetic, not a feel
  for the world. A curveball now and then is fine (about 1 in 10 of a list), and say so: "(curveball: math)".
- **A surprise in the answer.** The best ones have an answer people get wrong in an interesting way (it's far bigger,
  far smaller, or older than it feels), and an explanation that says why.
- **Known facts are fine.** A number many people know (88 piano keys, 162 MLB games) is a good question; give it a
  strict `spread` so only close guesses score well. But not ones nearly everyone knows exactly (seconds in an
  hour, years in a century): too easy.
- **Not a total guess.** Leave out questions where most people couldn't get within the right order of magnitude,
  with nothing everyday to reason from, like how many words are in a book or a document.
- **Stays true.** Prefer fixed facts over ones that change every month (follower counts, most-viewed videos, how
  many episodes so far). A current-figure question is fine when the "as of" year is in the prompt.
- **Fits the guess box.** Answers under about a trillion. Nothing like 52! or atoms in a body.
- **No "what percent of X comes from country Y"** (cobalt from Congo, emissions from China): Zach doesn't want
  them.
- **Common trivia is welcome**: well-known facts people half-remember (bones in the body, keys on a piano).
- **No new Compounding, Exponential or Bell curve questions**: those kinds have enough (2026-11-28). Leave them out
  even though they're the smallest kinds.
- **One clear answer** from a solid source. If sources disagree a lot, it's not a question.

## Phase 1: suggest

1. **Read what's ruled out:** `declined.md` in this folder.
2. **See what exists, by kind** (prompts, and how many per kind, so thin kinds get ideas first):

   ```bash
   python3 - <<'EOF'
   import re, collections
   s = open("src/games/ballpark/questions.ts").read()
   qs = re.findall(r'id: "([^"]+)",\n\s+kind: "([^"]+)",\n\s+prompt:\s*\n?\s*"((?:[^"\\]|\\.)*)"', s)
   by = collections.defaultdict(list)
   for i, k, p in qs: by[k].append(p)
   print(len(qs), "questions")
   for k, ps in sorted(by.items(), key=lambda x: len(x[1])):
       print(f"\n## {k} ({len(ps)})"); print("\n".join("- " + p for p in ps))
   EOF
   ```

   Also skip what the generated questions already cover (`generated.ts`): country populations, presidents, language
   speakers, animal top speeds (`animals.ts`), release years of movies and songs (`releases.ts`), IQ and height
   percentages, and the Sun-as-a-basketball distances (`formulas.ts`).

3. **Brainstorm** about 40, or the number or theme Zach gave (an argument like `video games` or `50`). Without a
   theme, lean towards the kinds with the fewest questions (but none in Compounding, Exponential or Bell curve). Be creative: the odd, the surprising, the everyday thing
   nobody has counted.
4. **Filter before showing anything.** Leave out an idea if it:
   - repeats or nearly repeats an existing prompt (same number, or the same idea with a different subject);
   - is in `declined.md` (removed: never; dropped for data: only with a new source; passed twice: never; passed
     once: allowed, but mark it "(passed before)");
   - needs mental math (unless it's one of the few curveballs, marked);
   - is a total guess: no everyday sense gets you to the right order of magnitude (word counts of books);
   - changes too often, or probably has no solid public source.
5. **Reply** with a numbered list grouped by kind. One line each: the prompt, then the likely answer in brackets.
   Add a short flag only when needed: "(curveball: math)", "(as of 2026)", "data may be thin", "(passed before)".
   Then stop and ask which numbers.

## Phase 2: build the picks

Do all the picks before reporting. For each one:

1. **Find the number** from one good source, and say so in `source` (a label and a URL). Wikipedia source text:
   `curl -s -A "wiki-reader/1.0" "https://en.wikipedia.org/w/index.php?title=<Title>&action=raw"`. Other pages:
   WebSearch, then the web-fetch agent. Save downloads in the scratchpad, not the repo.
2. **If the data isn't good** (sources disagree, only estimates of estimates), drop it and say why. Never estimate.
3. **Write it** in `src/games/ballpark/questions.ts`, in a new batch at the end of the list
   (`// ── More questions (batch N, Month Year) ──`), grouped by kind: a new `id` (lowercase with
   dashes, never reused), `kind`, `prompt` (with the unit in it when it isn't a percent or a count: "in meters"),
   `unit`, `countLabel` for counts, `answer`, `answerText` ("About 2%"; typing the shown number must score 100),
   `spread` only for answers most people roughly know, an `explanation` (two sentences or so: the number, then
   why it surprises), and `source`.
4. **Update the counts** `docs/ballpark.md` mentions ("with N fixed questions and 8 kinds, about 1 in N+8 each" in the generated
   questions paragraph): fixed questions, and fixed plus generated kinds.
5. **Run the checks:** `npm run format`, `npm run typecheck`, `npm run lint`, `npm test`
   (`questions.test.ts` checks units in prompts, answers shown, spreads and repeats).

Then **update `declined.md`**: numbers Zach didn't pick go under "Passed over" (move a "passed once" idea to "passed
twice"), and anything dropped goes under "Dropped for data" with the reason and date.

**Report:** a short table (prompt, answer, source), any number worth a second look, and what was dropped and why.
Don't commit unless asked.
