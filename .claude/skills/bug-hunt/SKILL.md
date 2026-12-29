---
name: bug-hunt
description: Tries to break a new game or big feature on a local copy before it goes live - playtesters, then passes that keep going until two in a row find nothing - and fixes what's certain. Use before offering to merge a new game or a big feature, or when Zach says to break something, bug bash it or hunt for bugs. Not in the nightly or weekly run.
---

# Bug hunt

Hivemind and friends both went live first and were hunted afterwards: 10 and 12 things to fix, some of them easy to see.
So this comes before the merge.

**What counts as big:** a new game, a new kind of page, or anything that changes what players in a room see of each other,
or what's saved. For a smaller change, the tests and the `yakpack-ui` check are enough.

## 1. Set up

- Only on a local copy, never yakpack.fun: `PORT=8792 node e2e/serve.mjs` (its rounds and countdowns are shorter than the
  live site's; to judge pace, take the two `_SECONDS` and `_MS` lines out for the run, and put them back).
- Write the checklist first, if there isn't one: `.claude/playtests/<name>.md`, in the same shape as the others. What to try,
  what's fine as it is, and tips.

## 2. First pass: playtesters

Four `playtester` agents at once, one of each kind: first-timer, impatient, group and critic. Give each the address, the
checklist and its kind. The critic isn't optional: uneven footer buttons got past three testers who only looked for bugs.

Repeat every bug yourself before you believe it.

## 3. More passes, on your own

Each pass picks things nobody has tried yet, from:

- **Being cut off:** a reload, a dropped connection, a phone locked for a minute, two tabs, Back at every step, an old
  link.
- **People:** the host leaves, someone joins late or comes back, someone's removed, everyone but one leaves, signed out,
  signing in halfway.
- **At once:** two people tap the same thing, a tap as the time runs out, a double tap on everything that moves.
- **Amounts:** none, one, full, one over the limit. The longest names and answers, emoji, only spaces, another script.
- **Slow:** a slow connection, a slow phone, the server saying no, a deploy halfway through.
- **Scores:** work them out by hand for one whole game, and compare on every screen.
- **What gets out:** nothing private in what other players' browsers are sent, and nothing that gives an answer away.
- **Next door:** does the same bug happen in the other games? Fix the shared part.

After each pass, fix what's certain, with a test that fails without the fix. A fix can break something, so the next pass
starts with what you just changed.

**Stop** after two passes in a row that find nothing new, or five in all. If the fifth is still finding things, say so: it
isn't ready.

## 4. Tell Zach

- **Fixed:** in a line each, worst first.
- **For Zach to decide:** a numbered list, only of what's a matter of taste, a game rule or a new feature, with what you'd do.
- **Not tried:** Safari, a real phone, a real TV, signing in with Google, or whatever it was.
- How many passes, and what the last two tried.

Add to the checklist what's worth trying again. If something should have been caught by a test or a rule in `yakpack-ui`,
suggest it.
