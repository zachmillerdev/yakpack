# Betcha

Rooms, TVs, switching games and names work the same in every game: [rooms.md](rooms.md).

Rooms only, 2 to 8 players (Start stays off with 1). A game is 1, 2 or 3 rounds (`schedule.ts`). With 2 to 4 players, a round is every pair facing off once, and the next round swaps who bids first. With 5 or more (`TWO_EACH_FROM`) that's too many (28 with 8), so each player faces two others a round, bidding first against one of them: a round is as many face-offs as players. Later rounds bring new opponents (over 3 rounds everyone meets, except with 8, where each meets 6 of the other 7), and nobody plays two in a row. Each face-off, in `BetchaRoom` (`worker/betcha-room.ts`), which keeps every deadline:

## 1. Intro

(`INTRO_MS`): the two names, then the category and how many are on the list.

## 2. Bidding

turns of 10 seconds, "Betcha I can name N", each bid higher (at most the list's size, or 30 in an open category), until one says "Prove it!" (said for them when the bid is already the most there can be). Running out of time bids 1 with no bid yet, and is a "Prove it!" after.

## 3. Betting

the players sitting out bet the one naming does or doesn't make it (±2), or pass. It ends after 10 seconds or once they all have, and is skipped with nobody sitting out.

## 4. Naming

after a 3-2-1 (`startsAt`), for the room's 1, 2 or 3 minutes. A listed category (`categories.ts`, from Slice's lists) checks each answer as it's typed (`checkAnswer`, Slice's matching) and ends as soon as there are enough; the one naming hears what didn't count ("France isn't on the list", or "There's more than one “Bush”", a `notice`).

An open category ("Pizza toppings") takes anything, with "I'm done" once there are enough; it ends by itself once enough are on our list (below), and skips the judging when time's up with nothing to judge or enough sure. The count is only answers sure to count: ours show green with a ✓, and ones we'll need the judge for show gold with a "?", as do their pips, with "1 for Ann to check" ("Ann judges · 1 to check" on the TV).

The judge can rule on those as they're named: ✓ counts (and can end it early), ✗ turns the chip red and struck through, tells the one naming, and doesn't count towards "I'm done". Changes wait for the judging, which then has only what's left (and is skipped when nothing is).

## 5. Judging

(open categories only, no clock shown): each open category lists some answers we know are right (`OPEN_KNOWN` in `categories.ts`; not all of them), in any capitals, singular or plural, or by another name, but with no typos (a near miss is often a different real thing: "Speakers" aren't "Sneakers"). Those start ✓; the judge decides the rest with a ✓ and ✗ on each row (they're at the top), and can change any. Done stays off until every answer is decided; the count and Done stay at the bottom of the screen. After 5 minutes, anything undecided counts, so a judge who wanders off can't stall the game.

The judge is the host, or when the host is naming, the first player sitting out, or with nobody sitting out, the one who called it. Phones and the TV name the judge from the bidding on (`judgeLine` in `lib/text.ts`: "Ann judges, or Cy if Ann names" until it's settled).

## 6. Result

"Time's up!" (or "Got 'em!") for a moment (`ENDING_MS`), then a "Proved it" or "All talk" stamp. Made it: they score their bid. Fell short: the caller scores it. Then the host's Next, at the bottom of a phone's screen.

## TVs, sound and leaving

Phones show everything, so a TV isn't needed. A TV (`components/Tv.tsx`) shows the same steps big and tells the room once its result has played (`revealDone`); the host's Next waits for that, or for 5 seconds after it should have. The room's sounds play on the TV, or on every phone without one; your turn and your answers' sounds are always on your phone.

Someone who joins mid-game sits the face-off that's on out, so they can bet on it, then plays in that round and each one after it (`withNewcomer` in `schedule.ts`). With up to 4 players they face everyone, so the game gets longer. Once that makes 5 or more, they face two others: in the round that's on they step in between a pair still to play (Ann vs Bob becomes Ann vs them and them vs Bob), and the rounds after it are drawn up again for everyone here. A face-off with a player who's left is skipped, and games aren't saved.
