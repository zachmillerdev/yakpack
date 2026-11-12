// The visitor's likes and dislikes on a game's categories. Loaded once per page load and shared by every component
// that shows vote buttons, so a vote made during a category still shows when the category is revealed.
import { useEffect, useSyncExternalStore } from "react";
import type { CategoryVote, MyVotes } from "./apiTypes";
import { ensureSession } from "./session";

interface Store {
  votes: MyVotes | null;
  loading: boolean;
  listeners: Set<() => void>;
}

const stores = new Map<string, Store>();

function storeFor(gameType: string): Store {
  let store = stores.get(gameType);
  if (!store) {
    store = { votes: null, loading: false, listeners: new Set() };
    stores.set(gameType, store);
  }
  return store;
}

function update(store: Store, votes: MyVotes) {
  store.votes = votes;
  store.listeners.forEach((l) => l());
}

function load(gameType: string) {
  const store = storeFor(gameType);
  if (store.votes || store.loading) return;
  store.loading = true;
  ensureSession()
    .then(() => fetch(`/api/me/votes?type=${encodeURIComponent(gameType)}`))
    .then((res) => (res.ok ? (res.json() as Promise<MyVotes>) : Promise.reject(new Error(String(res.status)))))
    .then((votes) => update(store, votes))
    .catch(() => update(store, {})) // Couldn't load: still let them vote; the server keeps the first vote anyway.
    .finally(() => {
      store.loading = false;
    });
}

/**
 * `votes` is null while loading. `vote` records a like or dislike straight away and sends it to the server, which
 * keeps only the first vote per category, so the result is put back to whatever the server says stands.
 */
export function useCategoryVotes(gameType: string): { votes: MyVotes | null; vote: (categoryId: string, v: CategoryVote) => void } {
  const store = storeFor(gameType);
  const votes = useSyncExternalStore(
    (listener) => {
      store.listeners.add(listener);
      return () => store.listeners.delete(listener);
    },
    () => store.votes,
  );
  useEffect(() => load(gameType), [gameType]);

  const vote = (categoryId: string, v: CategoryVote) => {
    const before = store.votes ?? {};
    if (before[categoryId]) return;
    update(store, { ...before, [categoryId]: v });
    ensureSession()
      .then(() =>
        fetch("/api/votes", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ type: gameType, categoryId, vote: v }),
        }),
      )
      .then((res) => (res.ok ? (res.json() as Promise<{ vote: CategoryVote }>) : Promise.reject(new Error(String(res.status)))))
      .then(({ vote: stood }) => update(store, { ...store.votes, [categoryId]: stood }))
      .catch(() => {
        // Didn't go through: take it back so they can try again.
        const { [categoryId]: _dropped, ...rest } = store.votes ?? {};
        update(store, rest);
      });
  };

  return { votes, vote };
}
