# Automerge, screenshots and scheduled runs

## Automerge

Pull requests Claude opens on its own (from `claude/` branches) can merge without anyone, if they're a kind that's turned on. Everything else waits, labelled `needs-zach`, with the reason in a comment.

- **What can** is in `scripts/automerge/scope.mjs`, in categories: `tests` (and what they share: `e2e/helpers.ts`, `e2e/layout.ts` and `worker/test/`), `docs` (the README, `docs/` and the playtest notes), `slice-data` (number updates, with a source), `deps` (patch updates, and minor ones to development tools), `fix` (a bug fix with a test, up to 400 lines) and `revert`. A correction to a game's words or facts of up to 10 lines doesn't need a test. A fix that changes CSS needs before and after screenshots in its description, and one that corrects a game's content (Ballpark's questions, Wildcard's animals, Her name's categories, or the scripts that build them) needs a source link. Hivemind's and Betcha's categories can be reworded, but not added or removed. New features, adding or removing questions, Dibs' grids, migrations, sign-in, paid Claude calls and their daily limits, `wrangler.toml`, game rules, Claude's instructions and the checks themselves never do.
- **Turn automerge on yourself** for one that waits, and it merges once the checks pass, whatever kind it is. A new push turns it off again. Claude does this for you when you've asked for the change: after the last push, once its Proof run has started (before that, `automerge.yml` turns it off again), with `gh pr merge <number> --auto --squash`, or in the cloud, `gh api -X PUT repos/zachmillerdev/yakpack/pulls/<number>/ccr/auto_merge -f merge_method=squash`.
- **Turn a category on** in the repository variable `AUTOMERGE` (Settings → Secrets and variables → Actions → Variables), like `tests,docs`. Empty or missing: nothing merges by itself.
- **`automerge.yml`** decides, running `main`'s copy of the rules, so a pull request can't loosen its own.
- **Issues a pull request fixes** (`Closes #12` in its description) are closed by `automerge.yml` once it has merged, since GitHub leaves them open when its own bot merges.
- **`proof.yml`** runs a bug fix's tests on the code without the fix: at least one must fail there. The end-to-end tests' helpers stay as the fix has them.
- **`smoke.yml`** opens every game on the live site, and looks for the home page's main buttons (`scripts/home-buttons.mjs`), after each deploy and once a day (GitHub doesn't start it for its own bot's merges, so `automerge.yml` waits for the merge and does) (`scripts/smoke.mjs`, which you can run yourself: `node scripts/smoke.mjs`). If the site's broken it opens an issue labelled `site-down`, and after a deploy, a pull request that reverts it. An issue saying the smoke test couldn't run means something before it failed (npm being down, say), and nothing is reverted.

It relies on these GitHub settings: a ruleset on `main` with nobody on its bypass list, requiring a pull request (0 approvals) and the checks `test`, `e2e` and `proof`; "Allow auto-merge"; and "Allow GitHub Actions to create and approve pull requests". If `main` doesn't require the checks, nothing automerges.

These rules catch mistakes. They aren't a lock: whoever has your GitHub access can still press Merge.

## Screenshots in pull requests

A pull request that changes how something looks shows it before and after, with the same screen, names and width in both: a phone (375px, and 320px if that's where it changes) and a desktop if that changes too. Crop to the part that matters.

`node scripts/pr-images.mjs before-375.png after-375.png` uploads them and prints a table for the description. They go on the `claude/screenshots` branch, which is never merged; deleting it breaks the pictures in old pull requests. They're public, so only use a local copy of the site and made-up names.

## Scheduled runs

Claude looks after the site on its own in three tasks in Claude's cloud. Each one's whole prompt is to run a skill, so changing what it does is a pull request:

- **Nightly** (`.claude/skills/nightly/SKILL.md`): reads the errors and failed checks, plays tomorrow's dailies on its own copy of the site, and fixes what it finds.
- **Weekly** (`.claude/skills/weekly/SKILL.md`): plays every game, tries to break one other part of the site (accounts, getting into a room, the TV, or history and results, in turn), fixes what the weekly tests found, checks 15 facts (`scripts/pick-facts.mjs`), updates old Slice numbers and packages, looks at what pages download (`scripts/page-sizes.mjs`), adds missing tests, and sums up the week.
- **Crash** (`.claude/skills/crash/SKILL.md`): starts when the site opens an issue labelled `crash`, not at a set time.

**Weekly tests** (`.github/workflows/weekly-tests.yml`) run on GitHub a few hours before the weekly run, for free: the end-to-end tests in Safari's engine, and five times over in Chrome to find the ones that only fail now and then.

Pause the tasks, or read what each run did, at [claude.ai/code/routines](https://claude.ai/code/routines).

Their cloud environment needs:

- **Network access:** Limited, with package managers, plus `yakpack.fun`, and `en.wikipedia.org` and `ourworldindata.org` for Slice numbers.
- **Network secret:** the logs token (see [Errors](server.md#errors)), for `api.cloudflare.com` only.
- **GitHub:** the Claude GitHub App, with access to this repository. Without it the runs can read (it's public) but not push.
- **Environment variables:** `LOGS_ACCOUNT`, `NODE_USE_ENV_PROXY=1` (so Node goes through the cloud's proxy) and `E2E_CHROME=/usr/bin/google-chrome`.

### Crash to fix

The first time a new kind of crash reaches the site, it opens an issue labelled `crash` ([Errors](server.md#errors)). That starts the crash run, which checks the report against the code, reproduces it and opens a pull request with a failing test and the fix. If it can't, or it's Zach's call, it says so on the issue. Made-up crashes get closed.

- **What it can cost:** at most 20 runs a day (`MAX_CRASHES_A_DAY` in `worker/errors.ts`), however many crashes anyone sends.
- **What starts it:** the task's GitHub trigger, `issues.opened`, only for the label `crash` and issues by `zachmillerdev` (the owner of the site's token). Only people with access to the repository can add a label, so nobody else's issue starts it.
- **Turn it off:** pause the task, or delete the `GITHUB_ISSUES_TOKEN` secret in Cloudflare.

To start Claude on something else from the Worker, call `openClaudeIssue` (`worker/claude-issue.ts`) with its own label, and give that label its own skill and task.

### Tomorrow's dailies

`npm run dailies` plays all six to their results at both widths, with right answers (`e2e/dailies.spec.ts`, part of the usual end-to-end tests too, so it can't fall behind the games). In `.wrangler/dailies/` it leaves each game's questions, answers and sources (`notes.md`), a screenshot of every screen, and all of them on a few sheets. `node scripts/check-week.mjs` checks today's and the next six days': every game has one, everything in it exists, and nothing came back too soon. `node scripts/try-guesses.mjs slice <category id> "a guess" …` says what counts, in Slice, Wildcard and Her name.

`UPCOMING=1 PORT=8791 node e2e/serve.mjs` runs a local copy of the site whose dailies for today are the live site's for tomorrow (`UPCOMING=2026-12-28` for another day in the coming week). It gets them from `GET /api/upcoming` (`worker/upcoming.ts`), which has the coming week and the 21 days before today, and which anyone can open: seeing a daily early is fine.
