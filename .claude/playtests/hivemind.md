# Playtesting Hivemind

Rooms only, 2 to 8 players. What the playtester starts from; add what each run learns.

## Retry

- Matching: dragging answers together, out, and from one match to another, and the same by tapping, on a phone. Unique: the ✓ and ✗. Do the scores add up?
- A double tap on Lock in as the last one to answer: it must not skip the reveal.
- Time running out with something typed, with and without a bet picked.
- Leaving at a round and at a reveal, as the host and as the last one to answer; coming back with your points.
- Joining late: the lowest bets are used up, one for each round missed.
- Eight players with eight different long answers, on a phone and on a TV.
- Not tried yet: a dropped connection, a phone's real keyboard over the bets.

## Fine as it is

- Nothing's checked against a list: whether an answer fits is the host's call.
- "Soda" and "pop" are different until the host matches them.
- A wrong bet scores nothing, and takes nothing away.
- Games aren't saved, so there's no history.

## Tips

- `e2e/hivemind.spec.ts` plays a whole game. A bet's button is "Bet 5", and it's gone once it's used.
- Set 5 rounds and 30 seconds in the lobby for short games.
