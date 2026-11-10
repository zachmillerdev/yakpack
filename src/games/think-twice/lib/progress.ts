/** How a puzzle ended: graded correct, partly correct, incorrect, or the player revealed the answer. */
export type Status = "right" | "partial" | "wrong" | "shown";

export interface Result {
  status: Status;
  hints: number;
}

export type Progress = Record<string, Result>;

// Same key and shape as the original single-file version, so saved progress carries over.
const KEY = "think-twice-v1";

interface StoredResult {
  status?: Status;
  right?: boolean;
  hints?: number;
}

export function loadProgress(): Progress {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as { results?: Record<string, StoredResult> } | null;
    const out: Progress = {};
    for (const [id, r] of Object.entries(raw?.results ?? {})) {
      // Very old saves only had `right: boolean`.
      out[id] = { status: r.status ?? (r.right ? "right" : "wrong"), hints: r.hints ?? 0 };
    }
    return out;
  } catch {
    return {};
  }
}

export function saveProgress(progress: Progress): void {
  try {
    const results: Record<string, StoredResult> = {};
    for (const [id, r] of Object.entries(progress)) results[id] = { ...r, right: r.status === "right" };
    localStorage.setItem(KEY, JSON.stringify({ results }));
  } catch {
    // Storage can be blocked (private windows, strict settings). The game still works; it just forgets.
  }
}
