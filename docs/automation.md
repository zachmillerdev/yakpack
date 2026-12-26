# Automerge, screenshots and scheduled runs

## Automerge

Pull requests Claude opens on its own (from `claude/` branches) can merge without anyone, if they're a kind that's turned on. Everything else waits, labelled `needs-zach`, with the reason in a comment.

- **What can** is in `scripts/automerge/scope.mjs`, in categories: `tests`, `docs` (the README and `docs/`), `slice-data` (number updates, with a source), `deps` (patch updates, and minor ones to development tools), `fix` (a bug fix with a test, up to 400 lines) and `revert`. A fix that changes CSS needs before and after screenshots in its description, and one that corrects a game's content (Ballpark's questions, Wildcard's animals, Her name's categories) needs a source link. New features, adding or removing questions, Dibs' grids, migrations, sign-in, the server's routes, paid Claude calls, `wrangler.toml`, game rules, what's collected from players, Claude's instructions and the checks themselves never do.
- **Turn automerge on yourself** for one that waits, and it merges once the checks pass, whatever kind it is. A new push turns it off again.
- **Turn a category on** in the repository variable `AUTOMERGE` (Settings → Secrets and variables → Actions → Variables), like `tests,docs`. Empty or missing: nothing merges by itself.
- **`automerge.yml`** decides, running `main`'s copy of the rules, so a pull request can't loosen its own.
- **`proof.yml`** runs a bug fix's tests on the code without the fix: at least one must fail there.
- **`smoke.yml`** opens every game on the live site after each deploy and once a day (GitHub doesn't start it for its own bot's merges, so `automerge.yml` waits for the merge and does) (`scripts/smoke.mjs`, which you can run yourself: `node scripts/smoke.mjs`). If the site's broken it opens an issue labelled `site-down`, and after a deploy, a pull request that reverts it. An issue saying the smoke test couldn't run means something before it failed (npm being down, say), and nothing is reverted.

It relies on these GitHub settings: a ruleset on `main` with nobody on its bypass list, requiring a pull request (0 approvals) and the checks `test`, `e2e` and `proof`; "Allow auto-merge"; and "Allow GitHub Actions to create and approve pull requests". If `main` doesn't require the checks, nothing automerges.

These rules catch mistakes. They aren't a lock: whoever has your GitHub access can still press Merge.

## Screenshots in pull requests

A pull request that changes how something looks shows it before and after, with the same screen, names and width in both: a phone (375px, and 320px if that's where it changes) and a desktop if that changes too. Crop to the part that matters.

`node scripts/pr-images.mjs before-375.png after-375.png` uploads them and prints a table for the description. They go on the `claude/screenshots` branch, which is never merged; deleting it breaks the pictures in old pull requests. They're public, so only use a local copy of the site and made-up names.

## Scheduled runs

Claude looks after the site on its own in two scheduled tasks in Claude's cloud. Each one's whole prompt is to run a skill, so changing what it does is a pull request:

- **Nightly** (`.claude/skills/nightly/SKILL.md`): reads the errors and failed checks, plays tomorrow's dailies on its own copy of the site, and fixes what it finds.
- **Weekly** (`.claude/skills/weekly/SKILL.md`): plays every game, updates old Slice numbers and packages, adds missing tests, and sums up the week.

Pause them, or read what each run did, at [claude.ai/code/routines](https://claude.ai/code/routines).

Their cloud environment needs:

- **Network access:** Limited, with package managers, plus `yakpack.fun`, and `en.wikipedia.org` and `ourworldindata.org` for Slice numbers.
- **Network secret:** the logs token (see [Errors](server.md#errors)), for `api.cloudflare.com` only.
- **GitHub:** the Claude GitHub App, with access to this repository. Without it the runs can read (it's public) but not push.
- **Environment variables:** `LOGS_ACCOUNT`, `NODE_USE_ENV_PROXY=1` (so Node goes through the cloud's proxy) and `E2E_CHROME=/usr/bin/google-chrome`.

**Tomorrow's dailies:** `UPCOMING=1 PORT=8791 node e2e/serve.mjs` runs a local copy of the site whose dailies for today are the live site's for tomorrow (`UPCOMING=2026-12-28` for another day in the coming week). It gets them from `GET /api/upcoming` (`worker/upcoming.ts`), which anyone can open: seeing a daily early is fine.
