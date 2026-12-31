# Playtesting Her name with friends

A room of 2 to 8 players. (The roll call and Name them all have their own tests.) What the playtester starts from; add what each run learns.

## Retry

- The reveal on a phone, a computer and a TV: does each flower end up in the right order, with the right total? Work out one whole game by hand.
- Two players naming the same woman: both score, and grow together.
- A name sent in the last second, and as the last one to answer.
- A reload at a round (locked in and not), at a reveal and at the end.
- Leaving at a round and at a reveal, as the host and as the last one to answer; coming back with your points.
- Joining late, and a TV that joins or leaves halfway through a reveal.
- Eight players with long women's names, on a phone and on a TV; a category with a long title.
- The TV's last screen with eight players, and its reveal when someone names a woman with a title ("Princess Tatiana of Greece and Denmark") near full height.
- A TV joining halfway through a reveal; the list of women failing to load (it retries by itself).
- First names alone ("kate", "taylor"): never someone obscure who goes by it.
- Not tried yet: a phone's real keyboard over the box, a real TV.

## Fine as it is

- The phone decides whether a name counts, so someone could cheat. Zach doesn't mind.
- A lone surname never counts. "Oprah" and "Beyoncé" do.
- There's no Give up: the others wait for the clock.
- A reload during a reveal plays it again, and someone who joined late has "No answer" for the rounds before (as in Wildcard).
- Someone who's left by the end isn't in the saved results (as in Wildcard).
- Leave room ignores a tap just after the page gets shorter, on purpose.
- No list of past games on Her name's page.

## Tips

- `e2e/her-name.spec.ts` plays a whole game. Who counts for a category is in `src/games/her-name/data/women.json` (big: read it with a script).
- The room's messages (its WebSocket) say which category is on.
