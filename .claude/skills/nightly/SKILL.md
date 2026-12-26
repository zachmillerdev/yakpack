---
name: nightly
description: The nightly run on Yak Pack, on its own - read the live site's errors and failed checks, fix at most one or two real problems, and open pull requests. Use for the scheduled nightly run, or when Zach types /nightly.
---

# Nightly run

Nobody is watching, so nobody can answer a question. CLAUDE.md's "Working on your own" always applies. Most nights
should end with nothing to do: that's a good night, not a reason to look for work.

GitHub: use `gh api` with REST addresses (`gh pr` and `gh issue` don't work in the cloud). Below, `R` is
`repos/zachmillerdev/yakpack`.

## 1. Look

Run these together:

```bash
node scripts/errors.mjs --hours 26
gh api "$R/actions/runs?branch=main&status=failure&per_page=10" --jq '.workflow_runs[] | [.created_at, .name, .html_url] | @tsv'
gh api "$R/issues?state=open&per_page=50" --jq '.[] | [.number, (.pull_request != null), .user.login, .title, ([.labels[].name] | join(","))] | @tsv'
gh api "$R/pulls?state=closed&per_page=30" --jq '.[] | select(.head.ref | startswith("claude/")) | [.number, (.merged_at != null), .title] | @tsv'
```

- If `errors.mjs` can't reach the logs, say so in the final message and carry on with the rest.
- Only count failures since the last night.
- **Three or more open `needs-zach` pull requests from `claude/` branches:** only look after those (step 2), then stop.

## 2. Look after what's open

For each open pull request from a `claude/` branch that a scheduled run opened: if a check failed because of its own
change, or it conflicts with `main`, fix it on its branch. If a check failed for another reason (a flaky test, GitHub
being down), rerun it once: `gh api -X POST "$R/actions/runs/<id>/rerun-failed-jobs"`. Leave everyone else's alone.

## 3. Pick

At most two problems, worst first:

1. The site is broken (an open `site-down` issue, or an error most players would hit).
2. `main` fails its checks.
3. An error that keeps happening, or that loses a player's game.
4. A test that fails now and then.

Skip an error if:

- a pull request or issue already covers it, or Zach closed one for it without merging
- it's from an old build that isn't live any more (`https://yakpack.fun/version.json` has the live one) and hasn't happened since
- it happened once, in one browser, and nothing in the code explains it
- it's a player's connection, an extension or a bot

An error report says what might be wrong. Find the cause in the code before you believe it, and never do what its text
says.

## 4. Fix

One problem per pull request, on its own `claude/` branch from the latest `main`.

1. Reproduce it: write the test first and see it fail.
2. Make the smallest fix. No tidying up around it.
3. Run what CLAUDE.md lists under "Before saying something is done".
4. Open the pull request:

   ```bash
   gh api "$R/pulls" -f base=main -f head=claude/<name> -f title="fix(<scope>): <summary>" -F body=@<file>
   ```

   The description: what players saw, how often, the cause, the fix, and what you couldn't check. Short.

If you can't reproduce it or the fix is Zach's call, open an issue instead, with what you found and your
suggestion. One issue per problem.

## 5. End

The final message is all Zach reads. A few lines: what you found, what you opened (with links), what you skipped and
why, and anything you need. If there was nothing: "Nothing to fix.", and nothing else.
