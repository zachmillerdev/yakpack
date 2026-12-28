// What the friends API says (worker/friends.ts). Shared by the browser and the Worker.
import type { RoomGameSlug } from "../../games/list";

/** Someone in one of your lists. `id` is the friendship's, not theirs. */
export interface FriendEntry {
  id: string;
  name: string;
}

/** A room with friends in it. */
export interface FriendsRoom {
  game: RoomGameSlug;
  code: string;
  /** The friends who are there. */
  friends: FriendEntry[];
  /** Still in the lobby, not playing yet. */
  lobby: boolean;
  /** Everyone there, friends or not. */
  players: number;
  max: number;
  full: boolean;
}

/** GET /api/friends */
export interface Friends {
  friends: FriendEntry[];
  /** Friend requests to you. */
  requests: FriendEntry[];
  /** Friend requests from you. */
  sent: FriendEntry[];
  /** Rooms you can join first, lobbies before games. */
  playing: FriendsRoom[];
  /** Friends can see when you're playing, and join. */
  visible: boolean;
}

/** You and someone in your room: nothing yet, a request you sent, one you got, or friends. */
export type FriendState = "none" | "sent" | "got" | "friends";

/** GET /api/friends/room/:game/:code: everyone in your room who can be a friend, by player id. */
export type RoomFriends = Record<string, FriendState>;

/** What you can do about someone in your room. */
export type RoomFriendAction = "send" | "cancel" | "accept" | "decline";
/** What you can do on the Friends page. */
export type FriendAction = "accept" | "decline" | "cancel" | "remove";

/** Sent to someone in a room when another player there does something about being friends with them. */
export interface FriendsMessage {
  type: "friends";
  /** The database bookmark to read from (worker/db.ts), so they see it. */
  bookmark: string | null;
}
