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

export function useRoomFriends(game: RoomGameSlug, room: { code: string; players: { id: string }[] }): LobbyFriends {
  const { code } = room;
  const [states, setStates] = useState<RoomFriends>({});
  // A slow answer can't undo a newer one.
  const turn = useRef(0);
  const look = useCallback(async () => {
    const mine = ++turn.current;
    const now = await fetchRoomFriends(game, code).catch(() => null);
    if (now && mine === turn.current) setStates(now);
  }, [game, code]);

  const players = room.players
    .map((p) => p.id)
    .sort()
    .join();
  useEffect(() => void look(), [look, players]);
  useEffect(() => onFriendsChange(() => void look()), [look]);

  const act = useCallback(
    async (playerId: string, action: RoomFriendAction) => {
      const mine = ++turn.current;
      setStates((now) => ({ ...now, [playerId]: AFTER[action] }));
      const now = await answerPlayer(game, code, playerId, action).catch(() => null);
      if (!now) void look();
      else if (mine === turn.current) setStates(now);
      return !!now;
    },
    [game, code, look],
  );
  return { states, act };
}
