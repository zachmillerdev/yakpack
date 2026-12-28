---
name: slice-ideas
description: Brainstorm new Slice categories for Zach to pick from, then build the ones he picks. Use when he asks for new Slice category ideas (e.g. "/slice-ideas", "/slice-ideas sports", "brainstorm more categories for slice") or picks numbers from a list this skill gave.
---

# Slice category ideas

Two phases: **suggest** (a checked, numbered list, then stop and wait), and **build** (only the numbers Zach picks).
The rules in CLAUDE.md ("Slice categories") always apply; this adds the routine around them.

## Phase 1: suggest

1. **Read what's ruled out:** `declined.md` in this folder.
2. **See what exists, by topic** (titles, and how many per topic, so thin topics get ideas first):

   ```bash
   python3 - <<'EOF'
   import re, collections
   s = open("src/games/slice/categories.ts").read()
   cats = re.findall(r'title: "([^"]+)",\n    topic: "([^"]+)"', s)
   by = collections.defaultdict(list)
   for t, topic in cats: by[topic].append(t)
   print(len(cats), "categories")
   for topic, ts in sorted(by.items(), key=lambda x: len(x[1])):
       print(f"\n## {topic} ({len(ts)})"); print("; ".join(ts))
   EOF
   ```

3. **Brainstorm** about 20, or the number or theme Zach gave (an argument like `sports` or `50`). Without a theme,
   lean towards the topics with the fewest categories. Mix free-typing and pick-list ideas.
4. **Filter before showing anything.** Leave out an idea if it:
   - repeats or nearly repeats an existing title (same measure, same set of answers);
   - is in `declined.md` (removed or lopsided: never; dropped for data: only with a new source; passed twice:
     never; passed once: allowed, but mark it "(passed before)");
   - is lopsided (one answer roughly over 45% of the top 8), or ends in a tie for last too big to combine;
   - is mostly unguessable (the top 8 is full of tiny places or obscure names: try a limit like "over 10 million
     people", or an "after X" title when one answer dominates);
   - probably has no solid public source.
5. **Reply** with a numbered list grouped by topic. One line each: the title, then 3–4 likely top answers. Add a
   short flag only when needed: "pick list", "close to lopsided (~40%)", "tie at the end", "data may be thin",
   "(passed before)". Before the list, one sentence on what was left out as lopsided. Then stop and ask which numbers.

## Phase 2: build the picks

Do all the picks before reporting. For each one:

1. **Find the numbers.** Use one source per category where possible, and say so in `source`.
   - Wikipedia source text (tables are easy to parse):
     `curl -s -A "wiki-reader/1.0" "https://en.wikipedia.org/w/index.php?title=<Title>&action=raw"`.
     An HTML error page means the title is wrong: find it with
     `https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srsearch=<words>`.
   - Our World in Data (FAO, World Bank and more) as CSV:
     `https://ourworldindata.org/grapher/<chart>.csv?v=1&csvType=full&useColumnShortNames=true`
     (columns `entity, code, year, <value>`; codes starting `OWID_` are regions). Its `population` chart helps
     filter small countries.
   - Other pages: WebSearch, then the web-fetch agent. Some sites (Towards Data Science, focus2move) refuse it.
   - Save downloads in the scratchpad, not the repo.
2. **Check the shape:** the top answer's share of the top 8 (over ~45%: rethink or drop), and ties at the end
   (combine them into one answer: `label: "A / B / C"`, `valueText: "4 each"`, other names as `aliases`, or
   `altIds` for a pick list). 5 to 8 answers.
3. **If the data isn't good** (sources disagree, numbers missing, mixed methods), drop it and say why. Never estimate.
4. **Write it** at the end of `DATA` in `src/games/slice/categories.ts`: `id`, `title`, `topic` (from `TOPICS`),
   `measure`, `list` for a pick list (country ids are ISO 3166 alpha-3, states are postal codes), `people` for
   people, `noShortcuts` when a lone last name could mean someone else, `answers` biggest first with `aliases`
   (nicknames, short forms, other spellings, roman and arabic numerals), a `note` only if it changes which answers count
   (a few words, naming no answer: "City limits.", "Voice roles count."), and `source`. Dates go in `measure`
   ("Copies sold, as of December 2026"), shown under the finished pie, unless they change the answer.
5. **Write the tests** in `src/games/slice/categories.expectations.ts`: free typing in `EXPECTATIONS` (lowercase
   guesses that must count, including typos and short forms; and real near-misses and too-vague names that must
   not), pick lists in `PICK_EXPECTATIONS` (at least 3 wrong picks, like the answers just below the top 8). If a
   "no" fails, decide whether the match is actually fair before loosening the test.
6. **Run the checks:** `npm run format`, `npm run typecheck`, `npm run lint`, `npm test`.

Then **update `declined.md`**: numbers Zach didn't pick go under "Passed over" (move a "passed once" idea to "passed
twice"), and anything dropped goes under "Dropped for data" or "Lopsided" with the reason and date.

**Report:** a short table (title, typing or pick list, answers, source), then what changed from the list (limits,
"after X", ties, a different measure), any data worth a second look, and what was dropped and why. Don't commit
unless asked.
