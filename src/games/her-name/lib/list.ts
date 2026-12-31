// "Name them all": your list of every woman you've named, kept on the server (worker/her-name.ts) so it follows you
// to other devices once you sign in. Names are added here straight away and saved in small batches; anything not
// yet saved waits in this browser (localStorage) and goes on the next try.
import type { ScoreCounts } from "../../../lib/daily/daily";
import { ensureSession } from "../../../lib/session";

const PENDING_KEY = "her-name-pending-v1";
/** The most ids one request saves (the server takes up to 200). */
const BATCH = 100;

export type Named = Map<number, number>; // woman id → when you first named her

function readPending(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(PENDING_KEY) ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((x): x is number => Number.isInteger(x)) : [];
  } catch {
    return [];
  }
}

function writePending(ids: number[]) {
  try {
    if (ids.length) localStorage.setItem(PENDING_KEY, JSON.stringify(ids));
    else localStorage.removeItem(PENDING_KEY);
  } catch {
    // Storage is off: they'll just be saved from memory.
  }
}

/** Your list (what the server has, plus anything this browser hasn't saved yet), and how long the other players' are. */
export async function fetchNamed(): Promise<{ named: Named; others: ScoreCounts }> {
  const res = await fetch("/api/her-name/list", { credentials: "same-origin" });
  if (!res.ok) throw new Error(`Couldn't load your list (${res.status})`);
  // (No `others` from a server older than this page, for a moment around a deploy.)
  const { named, others = [] } = (await res.json()) as { named: [number, number][]; others?: ScoreCounts };
  const map: Named = new Map(named);
  const now = Date.now();
  for (const id of readPending()) if (!map.has(id)) map.set(id, now);
  return { named: map, others };
}

/** Remember a newly named woman, to be saved with the next flush. */
export function queueNamed(id: number) {
  const pending = readPending();
  if (!pending.includes(id)) writePending([...pending, id]);
}

let flushing: Promise<void> | null = null;

/** Save what's waiting. Safe to call often: one save at a time, and failures wait for the next call. */
export function flushNamed(): Promise<void> {
  // Cleared only once the save is over (in .finally, which runs after this assignment, even when there was nothing to
  // save and it finished at once).
  flushing ??= saveWaiting().finally(() => {
    flushing = null;
  });
  return flushing;
}

async function saveWaiting(): Promise<void> {
  try {
    for (;;) {
      const pending = readPending();
      if (!pending.length) return;
      const batch = pending.slice(0, BATCH);
      // The first save makes this browser a guest, if it isn't anyone yet.
      await ensureSession();
      const res = await fetch("/api/her-name/list", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ids: batch }),
        keepalive: true,
      });
      if (!res.ok) return;
      writePending(readPending().filter((id) => !batch.includes(id)));
    }
  } catch {
    // Offline or the like: try again later.
  }
}
