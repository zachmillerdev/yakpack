# Hivemind

Rooms, TVs, switching games and names work the same in every game: [rooms.md](rooms.md).

Rooms only, 3 to 8 players: with 2, a round scores for both or for neither. (A game that's on carries on if only 2 are left.) The host picks the mode, 5, 10 or 15 rounds, and 30, 45 or 60 seconds a round. The room is `HivemindRoom` (`worker/hivemind-room.ts`), and the rules it shares with the browser are in `rules.ts`.

## A round

Everyone sees a category ("A pizza topping") and locks in one answer and one bet, which can't be changed. Bets are 1 to the number of rounds, and each can be used once a game: only the ones you have left are shown.

- **Matching** pays your bet if someone else gave the same answer, times how many of you gave it: a 5 when 3 said it is 15. **Unique** pays it if nobody else did. Otherwise you score nothing: a bet is never taken away from your score.
- A round without an answer uses up the lowest bet you have left, so everyone always has one bet for each round to come. Someone who joins late has used their lowest for each round they missed.
- What's typed when time runs out is sent by itself (`SEND_EARLY_MS`), on your lowest bet if you hadn't picked one.
- It ends when everyone here has locked in, or at the deadline. Someone who's just dropped out is waited for ([rooms.md](rooms.md)).

## Which answers are the same

`sameAnswer` (`same.ts`) ignores capitals, accents, spaces, punctuation, plurals, "and", "-ing" ("sleep" and "sleeping") and words like "the" and "your". It forgives one typo in answers of 6 letters or more, but not in the first letter ("carrot" and "parrot"), and not between words in `NOT_TYPOS` or two short "-ing" words ("baking" and "biking").

`SAME` lists things with two names ("TV" and "television", "couch" and "sofa"). It's short on purpose: "soda" and "pop" are different, until the host says they're the same.

## The reveal

Matches are found first (`groupAnswers`), and the host has the final say (`ruleOn`):

- **Matching:** each answer is a tile with who gave it and their bets (`Match.tsx`). The host drags one onto another to match them ("Pop" onto "Soda"), and back out to undo it. On a phone you hold it first, so a swipe still scrolls. Tapping one and then the other does the same. Everyone in a match scores, times all of them. Whatever was matched can be dragged out too, a typo or a plural ("glass" and "Glasses"); only answers typed the same always stay together. One dropped on "Doesn't count" scores nothing, however many gave it.
- **Unique:** everyone's answer has a ✓ or ✗, like Betcha's judging.

Nothing is checked against a list. Scores are always worked out from every round's answers, so a change shows in them straight away. An answer that scores nothing says why. If the host drops out, everyone's told, and someone else gets the controls after 20 seconds. Changes can only be made until the host taps Done.

## The standings

After each reveal but the last, everyone sees the standings with the round's points going up (`Climb.tsx`, timed in `climb.ts`). In Matching it's one match at a time, from the fewest people to the most, and the places change after each. In Unique it's everyone at once. The host can move on before it's finished. The last round's points go up on the final scores, with each match in the title's place, and only then does it say who won (after a reload, they've gone up already).

A TV shows the same. With one, phones say to watch it: at the reveal they show only your own answer and bet, and the host's still has the tiles. Without one, phones show everything. Games aren't saved.

## The meadow and the bees

- The meadow (`Meadow.tsx`) is behind every screen, on phones and on a TV (`TvStage`'s `backdrop`). Every 30 seconds a bee comes out of the hive, sips from a flower and flies home, one at a time. On a computer the hive, the flowers and the sun are at the sides, clear of the buttons, and the hills are lower and paler.
- A player's dot turns into a bee for a second when their answer's in, and when their points move them on the standings (`Dot`'s `bee`).
- Anything straight on the page, not on a card, needs a solid background, or it can't be read over the flowers: the footer, the names still to answer, and on a TV the standings' rows and the line at the bottom. A TV's screen reaches down to them with 8 players.
- Only transforms and opacity are animated, as old TVs run this too. With less motion, the meadow's still and there are no bees.

## Categories

`categories.ts`, a list of titles. A new one has to work in both modes: a few answers most people think of first (or nobody ever matches), and plenty of others that count (or nobody's ever alone). Start it with "A", "An" or "Something". A room asks each one once before repeating any.
