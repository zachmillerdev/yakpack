# Playtesting Betcha

Rooms only, 2 to 8 players (two face-offs each a round with 5 or more). What the playtester starts from; add what each run learns.

## Retry

- A TV with far more answers than fit: it went blank once (#51).
- Long names in a face-off on a narrow phone (#15).
- Leaving at each step (bidding, betting, naming, judging, result), as the one naming, the caller, the judge and the host.
- Judging while they're still naming, at the same moment as "I'm done" or the time running out.
- A bid and a "Prove it!" at the same moment, and at the very end of the 10 seconds.
- Scores after each face-off: the bid to whoever won it, and ±2 for each bet.
- Leaving when a later face-off is yours: the TV's "Up next" and the host's Next button said "undefined" and "Someone".
- A double tap on what ends a step (the judge's last ✓, the last bet): Leave room moved up under the finger.
- Leaving and coming back with a default name ("Shy Yak").
- Not tried yet: a dropped connection, long names, the 5 minutes of judging running out.

## Fine as it is

- Nobody can join once a game has started, except to come back.
- After 5 minutes of judging, whatever is undecided counts.
- Games aren't saved, so there's no history.
- Which category comes up is random, and a listed one ends as soon as there are enough.

## Tips

- The room's `state` messages have the phase, the category's id and the scores (`watchRoom` in `e2e/betcha.spec.ts`).
- Right answers: `getCategory(id)` in `src/games/betcha/categories.ts` (`answers` for a listed one, `known` for some of an
  open one's).
- Most categories that come up are open ones, so a script has to handle both kinds. Type names: a room's default ones are random.
- Bids and bets last 10 seconds, so do a whole turn in one step.
- Set 1 round and 1 minute in the lobby for short games.
