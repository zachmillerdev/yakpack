// Who's a friend among the players in your lobby, and asking or answering one. The room says when to look again.
import { useCallback, useEffect, useRef, useState } from "react";
import type { RoomGameSlug } from "../../games/list";
import { answerPlayer, fetchRoomFriends, onFriendsChange } from "./api";
import type { FriendState, RoomFriendAction, RoomFriends } from "./types";

/** What each action leaves you with, shown before the server's answered. */
const AFTER: Record<RoomFriendAction, FriendState> = { send: "sent", cancel: "none", accept: "friends", decline: "none" };

export interface LobbyFriends {
  /** By player id. Someone who isn't in it can't be a friend (you, in another tab), or isn't known yet. */
  states: RoomFriends;
  /** False if it didn't go through. */
  act: (playerId: string, action: RoomFriendAction) => Promise<boolean>;
}

/** How long to wait before asking again, each time asking fails. The last one repeats. */
const RETRY_MS = [1_000, 2_000, 4_000, 8_000, 15_000];

export function useRoomFriends(game: RoomGameSlug, room: { code: string; players: { id: string }[] }): LobbyFriends {
  const { code } = room;
  const [states, setStates] = useState<RoomFriends>({});
  // A slow answer can't undo a newer one.
  const turn = useRef(0);
  // While you're doing something, what the server says may be from before it: ask once that's done.
  const acting = useRef(0);
  /** How many times in a row asking hasn't worked. */
  const [fails, setFails] = useState(0);
  const look = useCallback(async () => {
    if (acting.current) return;
    const mine = ++turn.current;
    const now = await fetchRoomFriends(game, code).catch((err: Error) => err.message);
    const newest = mine === turn.current;
    if (newest && typeof now !== "string") setStates(now);
    // (403: you aren't in the room.)
    if (newest) setFails((n) => (typeof now === "string" && now !== "403" ? n + 1 : 0));
  }, [game, code]);
  useEffect(() => {
    if (!fails) return;
    const timer = setTimeout(() => void look(), RETRY_MS[Math.min(fails, RETRY_MS.length) - 1]);
    return () => clearTimeout(timer);
  }, [fails, look]);

  const players = room.players
    .map((p) => p.id)
    .sort()
    .join();
  useEffect(() => void look(), [look, players]);
  useEffect(() => onFriendsChange(() => void look()), [look]);
  const before = useRef(states);
  useEffect(() => {
    before.current = states;
  });
  const act = useCallback(
    async (playerId: string, action: RoomFriendAction) => {
      turn.current++;
      acting.current++;
      const was = before.current[playerId]!;
      setStates((now) => ({ ...now, [playerId]: AFTER[action] }));
      const now = await answerPlayer(game, code, playerId, action).catch(() => null);
      acting.current--;
      const others = acting.current;
      setStates((last) => (now && !others ? now : { ...last, [playerId]: now?.[playerId] ?? was }));
      void look();
      return !!now;
    },
    [game, code, look],
  );
  return { states, act };
}
