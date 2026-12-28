---
name: weekly
description: The weekly run on Yak Pack, on its own - play every game at both widths, update old Slice numbers and packages, add missing tests, open pull requests, and send Zach a summary of the week. Use for the scheduled weekly run, or when Zach types /weekly.
---

# Weekly run

Nobody is watching, so nobody can answer a question. CLAUDE.md's "Working on your own" always applies, and so do the
nightly skill's rules on GitHub (`gh api` only) and on fixing (its step 5). Open as many pull requests as there are real
problems, one problem each, in the order below. Don't look for something to change just to open one.

## 1. Look

Run the nightly skill's step 1, so you know what's open and what Zach has turned down (closed without merging: don't
open it again). Do its step 2 for what's open.

`npm ci`, then see that the checks pass on `main` before you change anything.

## 2. Play every game

On the built site on this machine, never the live one (it would add made-up players and scores):

```bash
PORT=8791 node e2e/serve.mjs   # in the background; ready when http://localhost:8791 answers. Stop it before `npm run e2e`.
```

Write throwaway Playwright scripts outside the repo's tracked files (Chrome is at `$E2E_CHROME`; `e2e/helpers.ts` and
the specs show how each game is played). For every game in `src/games/index.ts`, at a phone's width and a desktop's:
the start page, a Daily to its results, and a room with two players where it has one. Try what the tests don't: wrong
and empty answers, very long names, going back, reloading halfway, a second tab. Take screenshots and look at them.

- **A clear bug** (a crash, a lost game, a wrong score, text cut off or covered, a button that can't be reached): fix it.
- **Anything about taste, wording or rules:** put it in the summary.

Think Twice's grading and anything else that calls Claude won't work there: the key is a stand-in. That's not a bug.

## 3. Old Slice numbers

In `src/games/slice/categories.ts`, pick up to five categories whose numbers change (an "as of" or a year in the
`measure`, title or `source`) and are the longest out of date. Get the new numbers from the source each one names. Search results
can help find a page, but aren't a source: if you can't open the page, leave the category and name it in the summary.

- One pull request, titled `fix(slice): …`, with each source's link in the description. Update the "as of" too.
- CLAUDE.md's "Slice categories" rules still hold. If an update breaks one (now lopsided, a new tie), leave it for Zach.
- If who's in the top 8 changes, update `categories.expectations.ts` to match.

## 4. Packages

Development tools, to versions at least a week old, so a bad release has time to be caught:

```bash
npm update --before="$(date -u -d '7 days ago' +%F)" $(node -p "Object.keys(require('./package.json').devDependencies).filter((n) => n !== '@anthropic-ai/sdk').join(' ')")
npm audit
npm outdated
```

If `package-lock.json` changed, open one pull request (`chore: update development tools`) with what moved. If a check
fails with the new versions, leave out the package that causes it and say so. Updates to what the site ships
(`dependencies`, and `@anthropic-ai/sdk`, which the Worker uses) and major updates are Zach's call: name the ones worth doing in the summary. The exception is a security
warning in what the site ships: open a pull request for that on its own.

## 5. Missing tests

Last, tests for one piece of code that matters (scoring, saving a
game, rooms, matching answers) and has none. They have to check what the code should do, and fail if it breaks: break it
to see that, then put it back. If a test shows a bug, that's a fix, not a test.

## 6. The summary

The final message is all Zach reads. Under 15 lines:

- **Merged this week:** what changed for players, from the pull requests merged in the last 7 days.
- **Looks different:** every one that automerged (labelled `automerge`) and changed CSS: a line each, with links to its before
  and after pictures. Zach hasn't seen these, and may want them another way. Skip any whose
  comment says Zach turned automerge on.
- **Waiting for you:** each open pull request and issue, with its link and the one thing to decide.
- **Noticed:** at most three things from this run that are his call, the most useful first.
- **Couldn't do:** anything that failed or was blocked, and what would fix it.

Leave out an empty part.
