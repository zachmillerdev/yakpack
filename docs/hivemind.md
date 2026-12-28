# Hivemind

Rooms, TVs, switching games and names work the same in every game: [rooms.md](rooms.md).

Rooms only, 2 to 8 players. The host picks the mode, 5, 10 or 15 rounds, and 30, 45 or 60 seconds a round. The room is `HivemindRoom` (`worker/hivemind-room.ts`), and the rules it shares with the browser are in `rules.ts`.

## A round

Everyone sees a category ("A pizza topping") and locks in one answer and one bet, which can't be changed. Bets are 1 to the number of rounds, and each can be used once a game.

- **Matching** pays your bet if someone else gave the same answer, times how many of you gave it: a 5 when 3 said it is 15. **Unique** pays it if nobody else did. Otherwise you score nothing: a bet is never taken away from your score.
- A round without an answer uses up the lowest bet you have left, so everyone always has one bet for each round to come. Someone who joins late has used their lowest for each round they missed.
- What's typed when time runs out is sent by itself (`SEND_EARLY_MS`), on your lowest bet if you hadn't picked one.
- It ends when everyone here has locked in, or at the deadline.

## Which answers are the same

`sameAnswer` ignores capitals, accents, spaces, punctuation, plurals and "a", "the" or "my" at the start, and forgives one typo in answers of 6 letters or more, but not in the first letter ("carrot" and "parrot"). It knows nothing about meaning: "soda" and "pop" are different, until the host says they're the same.

## The reveal

Each player has a ✓ or ✗, set from the matches (`groupAnswers`), and the host has the final say on all of it (`ruleOn`):

- **✗** rules someone out. They're no match for anyone, so the others' multiplier drops, and someone left with no match gets a ✗ too. A ✓ puts it back.
- **Same as…** (Matching only) joins an answer to another one ("Soda" and "Pop"): everyone in both scores, times all of them. "Split up" takes it back.
- **✓** for someone who matched nobody asks who they matched. It's off when there's nobody they could match: in Matching, nobody scores alone.

Nothing is checked against a list, so whether an answer fits the category is the host's call too, in both modes. Scores are always worked out from every round's answers, so a ruling shows in them straight away. Rulings can only be changed until the host moves on.

A TV shows the same, and phones show everything too, so one isn't needed. Games aren't saved.

## Categories

`categories.ts`, a list of titles. A new one has to work in both modes: a few answers most people think of first (or nobody ever matches), and plenty of others that count (or nobody's ever alone). Start it with "A", "An" or "Something". A room asks each one once before repeating any.
