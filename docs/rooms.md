# Rooms

How playing with friends works in every game with rooms (`rooms: true` in `src/games/list.ts`). A game's own rules are in its own guide.

## The server

`POST /api/<game>/rooms` makes a room and returns a 4-letter code. Each code maps to one instance of `Room` (`worker/room.ts`), the one Durable Object for every game, which holds the room's state and every player's WebSocket (`/api/<game>/rooms/<code>/ws`). It hands everything to the game that's on. A Daily played in a room is an instance too, one per person and day.

`worker/room-server.ts` (`RoomServer`) does everything the games have in common. `worker/<game>-room.ts` extends it with the game's settings, messages, clock and what everyone sees. **Fix something shared in `room-server.ts`, not in one game**; `worker/rooms.test.ts` runs the same tests on every game.

Pitfalls:

- Rooms hibernate, so an idle one costs nothing. Only what's in `this.room` survives: a field kept on the class is forgotten.
- Rooms that are open during a deploy carry on with the state they have. A new field must be optional, and an old one can't change its meaning.
- `onMessage` returns false when nothing changed. Returning true sends the room to everyone and saves it.
- The games' classes aren't Durable Objects themselves: only `Room` is in `wrangler.toml`. Each game had its own until December 2026.
- What two games' rooms need to tell apart goes by `room.game`.
- Rooms are rate-limited per IP (`ROOM_LIMITER`).

The browser's side is `src/lib/rooms/`: `useRoomSocket.ts` keeps the connection through phone drops, `tickets.ts` keeps the reconnect secrets, and `protocol.ts` has the messages and limits every game shares.

### Keeping it quick

- **Tell everyone first, then save.** Cloudflare holds back what a room sends until what it had already written is safely stored, about 20 ms. So `broadcast` comes before `save`, everywhere.
- **Nobody waits for the database.** A finished game is saved with `saveFinished`: the final scores show at once, and the saved game's id (for the link to its results) comes in a later update. `onMessage`, `onWake` and `settle` can't be async, so nothing slow can creep in.
- **Dead connections are noticed fast.** A phone's connection often dies without saying so, and the game is frozen until that's noticed. The browser checks every 8 seconds, on every tap and on coming back to the page, and gives up on an answer after 2 seconds on a quick connection, longer on a slow one (`patience.ts`). Then it reconnects and sends again whatever didn't get there.
- **Codes are got ready early.** The first use of a code takes most of a second, as Cloudflare checks the whole world for it. So a page with a button that makes a room gets a code ready as it opens (`useReadyRoom`). Any game can use it. That makes no room: the code can still be taken, and then the room gets another. A new button that makes a room needs one too.

### Taps show at once

- What you tap shows straight away, before the room has answered. Each game's `predict` (in its `lib/useRoom.ts`, on top of `predictShared` in `predict.ts`) says what a message will do, and `useRoomSocket` shows that on top of the room's latest state until the answer comes.
- Each message has a number (`seq`; Betcha's bids already use `n`), and the room answers it with `done` after telling everyone: `ok: false` if it changed nothing. Then the screen goes back to how it was, and `Failed.tsx` says so at the top (unless the room sent its own message saying why).
- Only predict what the browser can be sure of. Whether a guess is right, or what comes next, waits for the room: those buttons show a spinner while their message is in `pending` (`isPending`).
- A new button that sends a message needs one or the other. A predicted message done twice must do nothing the second time.

## Players and the host

- Anyone with the code can join mid-game, in every game, and play the round that's on (in Betcha, bet on it) from 0 points. Rooms are full at the game's `MAX_PLAYERS`.
- The host (whoever created the room) changes settings, moves the game on and removes players (which asks first). Everyone starts it: see [The ready check](#the-ready-check). Each tap sends only the setting it changes and the room keeps the rest, so two quick taps can't undo each other.
- If the host drops out, the longest-standing player gets the controls after a minute (20 seconds in the middle of a Hivemind game, where everyone's waiting on the host), until they come back. If the host leaves, the next player is host for good.
- Each browser keeps a secret token per room, so a refresh or a dropped connection rejoins as the same player with the same score.
- A round that ends once everyone's answered (Ballpark, Offside, Wildcard, Hivemind) waits 5 seconds for someone who drops out (`allDone`), so a refresh doesn't cost them their turn. After that they don't hold it up.
- **Leave room** mid-game keeps the player and their points, and the game's page fills in the code for 30 minutes. Joining again under the same name, on any device, picks up where they left off. With a default name, the same browser gets it back whatever name it joins with (a new one replaces the default). Until then they're skipped and don't take up a place. The same goes for anyone who dropped out, once they've been gone 30 seconds (`SEAT_HELD_MS`; their own browser gets it back at any time), so the name of someone who's away can be taken over. Leaving from the lobby removes the player completely.
- When everyone's gone, the room waits 30 minutes for someone to come back. In Ballpark and Slice, it's deleted straight away if the last player used Leave room, unless a TV is showing it.
- A game played alone in a room isn't saved. Betcha's and Hivemind's games never are.
- The end of every player's row in a lobby (ready, friend, remove) is `RowEnd.tsx`: see [friends.md](friends.md).
- The bottom of every game's room, and of a Daily while it's played (the code, sound, Leave; no code in a Daily), is `RoomFooter.tsx`, which sets the buttons' size; a game only passes its colours. Its Leave room button (`LeaveRoom.tsx`) ignores taps for a moment after it moves: when the page gets shorter, it can land under a finger that's double-tapping something else.

## The ready check

Every game with friends starts once everyone's said they're ready, the first in the lobby and each one after it. Each player, the host included, has the same button (I'm ready, or Play again on the final scores), and ticks in the list of players show who's in. The last tap starts a 3-2-1, then the game. The room decides all of it (`checkReady` in `room-server.ts`); the button, the ticks and the 3-2-1 are `src/lib/rooms/Ready.tsx`, on phones, desktops and the TV.

- Slice and Dibs open with a 3-2-1 of their own, so they start straight away (`ownCountdown`).
- Games need 2 players to start (`MIN_PLAYERS`), or 3 in Hivemind (`minPlayers` in its room): with too few, Start game (or Play again) is off, with "Waiting for 1 more player". A game that's already on carries on however many leave.
- Someone who drops out is waited for 5 seconds (`DROPPED_WAIT_MS`), in case they're only refreshing, then not at all.
- Someone joining has to be ready too, and stops the 3-2-1 if it's running.
- Changing the settings, or going back to the lobby to (the host's Change settings), means everyone has to say so again.
- If so many leave that there are too few, whoever's left isn't ready any more: they tap again once someone joins.
- There's no starting without someone who's here and never taps: the host removes them, from the lobby.

## Names

Nobody has to pick a name to create or join a room, and an invite link goes straight into the lobby. Names are unique in a room, ignoring case. Without one, or with one that someone who's here already has, the room gives you a default ("Shy Yak", `src/lib/rooms/names.ts`).

In the lobby, the pencil after your name (`YourName.tsx`) changes it, and stands out while you still have a default. A name you pick is remembered for your next room; a default isn't. Names can't change once a game starts.

## After a round

Each screen fits a small phone with 8 players and no scrolling, so a round's answers and the standings are two screens in Offside, Ballpark, Slice and Hivemind. The host takes everyone from one to the other: See standings, then Next.

- In Offside, Ballpark and Slice it's one reveal in the room, with `standings` saying where it is (`standingsStep` in `room-server.ts`): `next` (they come next), `on`, or null when there are none. That's with a TV (it has them), playing alone, and after the last round, whose final screen is the standings (Ballpark's has everyone's last guess too). In Hivemind, the last round's points go up on the final screen. Wildcard has none, except on a TV: everyone's total is under their card.
- The button is `NextBar.tsx` (Betcha's and Wildcard's too), which is always at the bottom of a phone's screen, where the ready button is, and says "Waiting for Ann…" to everyone else. It ignores taps for a moment after a screen opens, so a double tap can't skip one. So does Play again.
- In a list of players, the highlighted row is always yours.

## On a TV

A room can be shown on a big screen everyone can see, by making it there, at `/tv` (`src/pages/Tv.tsx`). Each game's screens are its `components/Tv.tsx`, and the parts they share are in `src/lib/rooms/tv/`. Dailies can't be shown on a TV.

- **Making a room:** the remote's left and right on Create room switch games (`data-keep-arrows`, which `useArrowKeys` leaves alone). Nobody's in the new room yet, and the first to join becomes the host. On a phone the games are listed instead.
- A TV always makes its own room: there's no showing one made on a phone. The code isn't in the address. The tab remembers it (`sessionStorage`), so a reload shows the same room again, or the game it's switched to.
- **It isn't a player:** it connects with `?screen=1`, gets every update with an empty `you`, and can only say its reveal is over (`revealDone`).
- **The lobby** shows a QR code of the invite link (`src/lib/QrCode.tsx`) and the room's code. A small QR code stays in the header during the game, so people can join late.
- **Layout:** drawn at 960 × 540 and scaled to fill the screen, so it looks the same on any TV. TV browsers are old: see [testing.md](testing.md#testing-on-a-tv).
- **Phones** are told how many TVs are connected (`screens`). While there's one, they leave the shared parts of the screen to it, and play only the sounds that happen to you. The host can disconnect the TV, and the TV can leave. Either way the room carries on, and phones go back to showing everything.
- **Reveals:** a TV's browser runs behind, so phones don't go by the clock. They wait for its `revealDone`, or for 5 seconds after it should have finished.
- While a TV shows a room, the room isn't deleted for being empty. A TV that's switched off doesn't close its connection, so the room lets it go after a minute without a ping (`worker/screens.ts`).

## Switching games

The lobby's Game bar (`src/lib/rooms/GameSwitch.tsx`) shows everyone the game. It can have a line on how to do well under the name (`tagline`, Her name's so far). The host's Change switches the whole room to any other game with rooms, only from the lobby, and points don't carry over. They all take 8 players.

It stays the same room: the same code, players, colours, host and TVs, with the new game's lobby (`switchGame` in `worker/room.ts`, `takeOver` in `room-server.ts`). Every screen gets a `moved` message, goes to the new game's page, and connects to the room again as the same player, as every game shares one list of reconnect secrets (`roomTickets`). Anyone who connects from another game's page later, like an old invite, is sent to the right one.

## From the home page

- **Host a game** opens a Slice room, and the host picks the game from there. A room made or joined on the home page goes back there on Leave room, even after a game switch: the link carries `FROM_HOME` (`useOpenedFromHome` and `useFollowMove` in `GameSwitch.tsx`). Being refused (room full, and so on) shows on the game's page.
- **Join with a code:** the home page asks which game the code's room is on (`GET /api/rooms/:code`, `findRoom` in `worker/room-codes.ts`), then opens `/<game>?room=CODE`.
