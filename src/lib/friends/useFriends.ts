// Your friends and the rooms they're in, asked for again every so often while a page that shows them is open.
import { useSyncExternalStore } from "react";
import { fetchFriends, onFriendsChange } from "./api";
import type { Friends } from "./types";

const EVERY_MS = 15_000;

interface State {
  /** Null until the server's answered. */
  friends: Friends | null;
  /** The last try didn't work. */
  failed: boolean;
}

let state: State = { friends: null, failed: false };
const listeners = new Set<() => void>();
let stop: (() => void) | null = null;
/** Counts what's been asked and set, so a slow answer can't undo a newer one. */
let turn = 0;

function set(next: State) {
  state = next;
  for (const listener of listeners) listener();
}

/** The server's answer to something you did. */
export function gotFriends(friends: Friends) {
  turn++;
  set({ friends, failed: false });
}

export async function refreshFriends() {
  const mine = ++turn;
  const friends = await fetchFriends().catch(() => null);
  if (mine === turn) set(friends ? { friends, failed: false } : { ...state, failed: true });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!stop) {
    void refreshFriends();
    let tick = 0;
    const timer = setInterval(() => {
      tick++;
      // With no friends there's only a request to look for: a quarter as often.
      if (state.friends && !state.friends.friends.length && tick % 4) return;
      if (document.visibilityState === "visible") void refreshFriends();
    }, EVERY_MS);
    const off = onFriendsChange(() => void refreshFriends());
    stop = () => {
      clearInterval(timer);
      off();
    };
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    stop?.();
    stop = null;
  };
}

export const useFriends = (): State => useSyncExternalStore(subscribe, () => state);
