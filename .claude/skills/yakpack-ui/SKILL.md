---
name: yakpack-ui
description: Zach's taste in how Yak Pack looks and reads - rules with examples, what a first mockup must show, and a check to do before showing Zach anything. Use before any mockup, new screen or redesign, and before any change to how something looks, reads, moves or sounds, in any game, the home page, a room or the TV, even a one-line change to the text.
---

# Yak Pack UI

Read it before you draw, and check against it before you show. It adds to these, and doesn't repeat them:

- **CLAUDE.md**, "How I like to work": short text, both widths, options before building, pictures in the pull request.
- **[docs/rooms.md](../../../docs/rooms.md)**: what a lobby has, the host, ready checks, names, the TV.
  **[docs/friends.md](../../../docs/friends.md)**, **[docs/sound.md](../../../docs/sound.md)**, and the game's guide.
- **[docs/testing.md](../../../docs/testing.md)**: `checkLayout`, and testing on a TV.

Paths are from `src/`. If one is gone, find what replaced it and fix the line here.

## 1. Rules

### First

- **Use what's there.** Open the same screen in another game first, and reuse its parts; only colours and fonts change.
  _Wildcard's first lobby mockup had its own room code card and Leave button. It now uses the shared ones, in
  `lib/rooms/`._
- **Take things away.** For each word, chip, icon and number: would anyone miss it? Is it already on this screen? _A
  room's final screen went from every answer in colour to the final points._
- **It should explain itself.** If it needs a hint to work, or a key to its colours or emoji, redraw it. _Hivemind's
  host used to tap answers and pick from a menu. Now they drag the same ones together
  (`games/hivemind/components/Match.tsx`)._
- **During a game, everything fits on the screen without scrolling,** on a phone most of all. If it can't, split it into
  separate screens, or take out what isn't needed right then. _Standings don't have to show all the time: Hivemind has
  them on their own screen after each round (`games/hivemind/components/Climb.tsx`)._
- **Draw it full.** Eight players, ten friends, the longest name, one more game next month. It shouldn't get noisy or
  need a new layout. _The home page's friends are one strip that scrolls sideways (`pages/FriendsStrip.tsx`)._
- **Fix it everywhere.** Something wrong in one game is often wrong in the others. Check them all, and fix the shared
  part. _Footer buttons of different heights came back in a second game, until every game got
  `lib/rooms/RoomFooter.tsx`._

### Text

- **Say it once.** Not the game's name, the room code or a card's title again, or a total that's in the table below.
  _The winner's title is a name and a trophy; the score is in the standings._
- **Say exactly what happens,** in the word for it, and use a word for only one thing. _It's "Send a friend request",
  not "Add": the other person has to accept (`lib/rooms/RowEnd.tsx`)._
- **An example spells out each number.** _"If you bet 5 and 3 players said it, including you, you score 15."_
- **What changes the answer goes where it's read,** in the title or right under it. Cutting text never means hiding
  this. _Her name's note on who counts moved up under the round's title._
- **How to play is short, and opens in a sheet** from the `?`. _`games/hivemind/components/HelpSheet.tsx`_

### Layout

- **Cards are as tall as what's in them.** Don't stretch one to match its neighbour (`align-items: start`).
  _`games/slice/components/Slice.module.css`_
- **The same kind of thing is the same size and lines up:** rows, tiles, icons, scores, headings. A row keeps an empty
  column for what it doesn't have. _`lib/rooms/RowEnd.tsx`_
- **Things that belong together look like one group,** not loose pieces of different sizes and styles.
- **Nothing jumps.** Leave room for what comes later, and show the same thing in the same place each time. _Dibs' reveal
  puts every word in one spot, whoever found it (`games/dibs/components/Reveal.tsx`)._
- **Text reads clearly over any picture or background,** with something solid behind it if need be. _`docs/hivemind.md`_
- **What matters most is on top.** In a list that grows as you play, that's the newest.

### Buttons and taps

- **Plain and flat.** No thick bottom edges or shadows. One main button; the others are quieter. _`lib/ui/ui.module.css`_
- **Side by side, buttons match** in height and style. Icon buttons go with icon buttons.
- **Keep risky buttons away from common ones.** _Join was beside Remove, so friends who are playing got their own card
  at the top (`pages/Friends.tsx`)._
- **Ask before removing someone,** a friend or a player (`lib/ui/Confirm.tsx`). Nothing else asks, even a locked-in answer.
- **Remove is a word where there's room, and ✗ in a lobby's tight rows.**
- **Otherwise, one tap does it.** No screen in between that only says "ready?" or "are you sure?". _Play opens the
  daily; How it works shows only before your first._
- **A tap shows at once.** If it has to wait for the server, it gets a spinner. _`lib/rooms/predict.ts`,
  `lib/ui/BusyButton.tsx`_
- **Back goes where you came from:** the home page, the room, the results or that page of the list. It says where.
  _`lib/daily/useBackToDaily.ts`. Try every way in._

### Rooms and lobby

- **No logo, game title or room code across the top of a room.** The Game bar and the footer say it.
- **The host is a crown, and your row is highlighted** (`lib/rooms/HostCrown.tsx`). A "You" tag is fine where there's
  room; drop it where it crowds the row, like on a phone.
- **A button that's off says why,** in a few words. _"Waiting for 1 more player" (`lib/rooms/Ready.tsx`)._
- **Don't give away early** what others answered or scored, or the topic before the clock starts.
- **Draw what each person can do:** the host, a guest, someone signed out, someone who joins late.

### Phone

- **The question, the clock and the box stay in view while typing.** Answers go under the box, never push it down.
  _`useKeepTopAboveKeyboard` in `lib/viewport.ts`_
- **The keyboard stays open between answers,** with no contacts or autofill. _`games/betcha/components/Naming.tsx`_
- **A new screen starts at the top.** _`lib/rooms/useScrollToTopOn.ts`_
- **Playing never sets off the phone:** no zooming, selecting text or swiping back by accident.

### Desktop

- **Buttons keep their natural width.** A button as wide as the page is for phones.
- **Use the room there is:** columns with space between them, not a phone layout stretched out, squashed or lopsided.
- **Every game's page frame is 860px wide:** home, playing and results. New games too, unless Zach says otherwise.
- **Background and scenery are one place, seen from one angle.**
- **Scenery is a few shades of the page's own colour, low along the bottom.** If you notice it before the game, it's too
  much. _`games/slice/components/Windowsill.tsx`_

### TV

- **Big, centred and spread out,** to be read from a sofa: the category, the clock and the names most of all.
- **What everyone shares is on the TV, and the phones drop it.** They keep what's yours. _`lib/rooms/tv/TvStage.tsx`_
- **Few presses with a remote.** Everything fits without scrolling; what doesn't is "+3 more".
  _`games/betcha/components/Tv.tsx`_

### Motion and sound

- **Ease between stages.** No sudden cuts, and a steady speed however many things there are.
- **Build up to a result.** Smallest first, points going up as they land, and nothing on screen gives it away before.
  _`games/hivemind/components/Climb.tsx`_
- **Decoration stays quiet.** It's welcome if it's small, slow and out of the way of the text.
  _`games/hivemind/components/Bees.tsx`_
- **A sound lands with what it's for,** and special moments get their own. Offer a few to listen to before adding one.

## 2. What a first mockup shows

Not a sketch: the site's real fonts, colours and parts, from start to finish. Best is the real page with made-up data.

- **Widths:** phone (375px) and desktop (1280px). The TV too, if the game or screen has one.
- **Amounts:** none, one, and full (8 players, 10 friends, the longest list).
- **Long:** 8-letter names with wide letters (`e2e/long-names.spec.ts` has some), the longest answer and category.
- **Dailies:** not played, and already played.
- **Every state a row can be in** (asked, playing, away, full), and what you can still do in each. _A friend who was
  playing couldn't be removed: their row only had Join._
- **People:** the host, a guest, and signed out, wherever they see or can do different things.
- **For a change:** before and after. **For a choice:** about three options that really differ, and which you'd pick.
  Asked for a redesign, don't stay close to what's there.

## 3. Before showing anything

1. Take full-size screenshots of every state above, at each width. Not thumbnails or one contact sheet.
2. Open and look at **every one**. First as someone who's never seen the game: what do I tap, and what just happened?
   Does playing on a phone need a scroll? Then for what's off: uneven gaps, things nearly lined up, cut-off text.
3. Go through section 1, rule by rule. Tap through it too: every Back, and a double tap on every button that moves.
4. Run `checkLayout` on it if it's a real page.
5. Fix what fails, and take the pictures again.
6. Show it, and say in a few lines what you fixed and what you're unsure about. Don't list what passed.

## 4. How it grows

- When Zach corrects something that would apply to another screen, suggest a line for this file at the end of your
  reply. **Only add it after a yes.** If Zach changes their mind about a rule here, suggest the new wording.
- The second time the same problem comes up, suggest a test as well. For layout, that's `checkLayout` (`e2e/layout.ts`).
- A choice for one game goes in that game's guide, not here. Keep this under 150 lines: to add one, merge or cut
  another.
- The repository is public. Sum up feedback in your own words, with nothing personal.
