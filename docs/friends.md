# Friends

People in the same room can become friends, then see which room the other's in and join it. Guests can too: their friends belong to that browser until they sign in, when they move to the account.

## In a lobby

Each player's row ends with the same columns in every game (`src/lib/rooms/RowEnd.tsx`): whether they're ready, whether they're a friend, and the host's ✗. An icon that isn't for a row leaves its column empty, so they line up.

- Tap the friend icon to send a friend request. Theirs lights up, and opens Accept and Decline. Someone who asks you after you've asked them is a friend straight away.
- **Declining is quiet.** Whoever asked still sees "Friend request sent" and can't ask again, even by cancelling it and sending another (`declined` and `withdrawn` in `friendships`).
- An icon always says what the server does: if a tap doesn't go through it goes back, and it keeps asking until it knows (`useRoomFriends.ts`).
- Removing a player or a friend asks first (`src/lib/ui/Confirm.tsx`).

## Joining a friend

The home page (a strip across the top that scrolls sideways, `FriendsStrip.tsx`), the Friends page (`/friends`) and each game's Play with friends card (only that game, and at most three, among the ways to join: `src/lib/rooms/JoinRoom.tsx`) list the rooms friends are in, one entry per room. They ask again every 15 seconds while they're in view, or every minute if you have no friends yet (`useFriends.ts`).

- These lists change by themselves, so a tap does nothing for a moment after one does: it may have been meant for what was there before (`src/lib/useTapGuard.ts`).
- Joining needs no OK from the host, like the room's code. Someone the host removed isn't offered that room, but can still use the code.
- "Friends can join my games", on the Friends page, turns off being listed (`users.hide_playing`).
- Friends see the last name you picked in a room, never the room's name for you ("Shy Yak"), your Google name or your email.
- A Daily is never listed. Someone in two rooms is listed in the newer one.
- A TV's browser isn't offered any.

## The server

`worker/friends.ts` answers everything under `/api/friends`. `friendships` has one row for any two people, whoever asked. A browser never sees a user id: it names a player in its room, or a friendship.

`playing` says which rooms each player is in. Rooms write it themselves whenever they save (`listPlayers` in `room-server.ts`), after everything else, and a game carries on if that fails. It's only a pointer: before a room is shown, the room itself is asked who's there (`/look`), so an old row never shows. The nightly run clears any left behind.

When someone asks, cancels or accepts in a room, the room passes a `friends` message to the other player, and their page asks again. It has the database bookmark in it, so they never read a copy from before.

Someone can have 200 friends and sent requests, 30 waiting for them to answer, and send or answer 30 a minute (`FRIENDS_LIMITER`; everyone at one address, 200: `FRIENDS_HOUSE_LIMITER`). Asking about a room you aren't in gets the same answer as for one that doesn't exist, and only so many times, so it can't be used to find room codes.
