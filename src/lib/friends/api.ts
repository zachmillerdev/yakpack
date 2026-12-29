// Asking the server about friends (worker/friends.ts), and hearing about changes.
import { bookmarkCookie } from "../dbBookmark";
import { withTimeout } from "../timeout";
import type { FriendAction, Friends, FriendsMessage, RoomFriendAction, RoomFriends } from "./types";

/** The server's answer. Throws if it couldn't. */
async function ask<T>(path: string, body?: object): Promise<T> {
  const init: RequestInit = body ? { method: "POST", body: JSON.stringify(body) } : {};
  const res = await withTimeout((signal) => fetch(`/api/friends${path}`, { ...init, credentials: "same-origin", signal }));
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as T;
}

export const fetchFriends = () => ask<Friends>("");
export const answerFriend = (id: string, action: FriendAction) => ask<Friends>(`/${id}`, { action });
export const setVisible = (visible: boolean) => ask<Friends>("/visible", { visible });
export const fetchRoomFriends = (game: string, code: string) => ask<RoomFriends>(`/room/${game}/${code}`);
export const answerPlayer = (game: string, code: string, playerId: string, action: RoomFriendAction) =>
  ask<RoomFriends>(`/room/${game}/${code}`, { playerId, action });

const heard = new EventTarget();

/** The room passed on that someone did something about being friends with you. */
export function friendsMessage({ bookmark }: FriendsMessage) {
  // So what's read next already has it.
  if (bookmark) document.cookie = bookmarkCookie(bookmark);
  heard.dispatchEvent(new Event("change"));
}

/** Calls `listener` then, and when the page comes back into view or online. Returns how to stop. */
export function onFriendsChange(listener: () => void): () => void {
  const onVisible = () => document.visibilityState === "visible" && listener();
  heard.addEventListener("change", listener);
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("online", listener);
  return () => {
    heard.removeEventListener("change", listener);
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("online", listener);
  };
}
