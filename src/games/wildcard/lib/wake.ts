// Waking the jungle (components/Jungle.tsx). It's behind the whole page, far from the cards, so they tell it here.
const listeners = new Set<() => void>();

/** A wildcard's just turned face up: every eye in the jungle opens. */
export const wakeJungle = (): void => listeners.forEach((wake) => wake());

/** Calls `wake` each time. Gives the way to stop. */
export function onWake(wake: () => void): () => void {
  listeners.add(wake);
  return () => void listeners.delete(wake);
}
