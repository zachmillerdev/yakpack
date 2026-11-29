---
name: her-name-ideas
description: Brainstorm new Her name categories for Zach to pick from, then build the ones he picks. Use when he asks for new Her name category ideas (e.g. "/her-name-ideas", "/her-name-ideas sports", "more categories for her name") or picks numbers from a list this skill gave.
---

# Her name category ideas

Two phases: **suggest** (a checked, numbered list, then stop and wait), and **build** (only the numbers Zach picks).
The rules in CLAUDE.md ("Her name") always apply; this adds the routine around them. The README's Her name section says
how the list and categories are built.

## Phase 1: suggest

1. **Read what's ruled out:** `declined.md` in this folder.
2. **See what exists**, with each category's size (retired ones marked):

   ```bash
   node -e '
   const src = require("fs").readFileSync("src/games/her-name/categories.ts", "utf8");
   const f = require("./src/games/her-name/data/women.json");
   for (const m of src.matchAll(/\{ id: "([^"]+)", title: "([^"]+)"[^\n]*/g))
     console.log((f.categories[m[1]]?.length ?? "?") + "\t" + m[2] + (/retired: true/.test(m[0]) ? "  (retired)" : ""));'
   ```

   The first-name letters (`letter-a`…) come from `LETTERS` in `categories.ts`.

3. **Brainstorm** about 20, or the number or theme Zach gave (an argument like `sports` or `30`). Say for each whether
   it can be **worked out from the list** (`scripts/her-name/derived.mjs`: birth and death years, names, mixes of two
   categories) or **needs a Wikidata query** (`scripts/her-name/queries.mjs`). Zach may ask for list-only ones: those
   need no new downloads.
4. **Size them up before showing anything.** For list-only ideas, count straight from `women.json` (below). For
   query ideas, count on QLever (`https://qlever.dev/api/wikidata`, as `build.mjs` queries it) among women with 10+
   Wikipedias, or skip the idea if a count can't be had. Leave an idea out if it:
   - has under 1,000 women, unless about 100 or more are above Deep cut (rank under 6,000; `data.test.ts` checks 90);
   - is mostly the same women as an existing category of about its size (roughly 70% or more), or repeats one. A
     bigger category it sits inside (Singers, for Singers born in 1990 or later) is fine: that's what `group` is for;
   - is in `declined.md` (removed: never; passed twice: never; passed once: allowed, marked "(passed before)");
   - rests on Wikidata data that's loose for it (look at the top 40 for junk: royals in a job, wrong birth years).

   ```bash
   # Count a list-only idea, its overlap with each category, and the best-known 10. Edit `test`.
   node -e '
   const f = require("./src/games/her-name/data/women.json"), W = f.women, set = {};
   for (const [k, g] of Object.entries(f.categories)) { let r = 0; set[k] = new Set(g.map((x, i) => (r = i ? r + x : x))); }
   const inCat = (k, i) => set[k].has(i);
   const test = ([id, name, aliases, born, died], i) => born >= 1990 && inCat("singers", i);
   const hit = W.flatMap((w, i) => (test(w, i) ? [i] : []));
   console.log(hit.length, hit.slice(0, 10).map((i) => W[i][1]).join(", "));
   for (const [k, s] of Object.entries(set)) { const n = hit.filter((i) => s.has(i)).length; const p = n / Math.min(s.size, hit.length);
     if (p > 0.6) console.log(`  ${k}: ${Math.round(p * 100)}% of the smaller`); }
   console.log("above Deep cut:", hit.filter((i) => i < 6000).length);'
   ```

5. **Reply** with a numbered list grouped by kind (jobs, places, eras and lifespans, names, mixes). One line each: the
   title, its count (and how many are above Deep cut, for one under 1,000), 3 best-known women in it, and "list" or
   "query". Add a short flag only when needed: "overlaps X
   (~60%)", "data needs a fix", "(passed before)". Then stop and ask which numbers.

## Phase 2: build the picks

Do all the picks before reporting. For each one:

1. **Write the rule**: a function in `DERIVED` in `derived.mjs`, or a pattern in `QUERIES` in `queries.mjs` (a new
   query only fetches that one; `build.mjs` caches the rest in `scripts/her-name/.cache`). Never delete the cache
   folder for this: a full refresh pulls in Wikidata's other changes too (new women, dropped ones).
2. **Add it to `categories.ts`** in its section: `id` (never reused), a short `title`, a `group` for anything it
   overlaps (both groups for a mix, like `["music", "americas"]`), and a one-sentence `note` only when what counts
   needs saying (never naming or hinting at an answer).
3. **Check the lead-in** reads right: `promptLead` gives "Name women who are" + title, "who" for Born/Died/Lived/Married,
   "whose" for "First name…", "with" for "Matching…" or "A …". Add a case if a new title needs one.
4. **Rebuild:** `node scripts/her-name/build.mjs` (with the cache, it takes seconds plus any new query). Check the
   count, and look at the top 40 for women who shouldn't be there. Fix a rule rather than the data; for one woman
   Wikidata gets wrong, use `CATEGORY_FIXES` in `people.mjs`.
5. **Write the tests** in `src/games/her-name/data.test.ts`: in "includes", famous women who must count; in "leaves
   out", ones who mustn't (the near misses the rule is there for). New lead-ins go in "a round's prompt" in
   `women.test.ts`.
6. **Run the checks:** `npm run format`, `npm run typecheck`, `npm run lint`, `npm run coverage`.

Then **update `declined.md`**: numbers Zach didn't pick go under "Passed over" (move a "passed once" idea to "passed
twice"), and anything dropped goes under "Dropped" with the reason and date.

**Report:** a short table (title, count, list or query, group), any rule or data worth a second look, and what was
dropped and why. Say that past days keep working (retire, never delete). Don't commit unless asked.
