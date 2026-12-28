// How a round's points go up on the standings: in Matching, one match at a time from the smallest to the biggest; in Unique,
// everyone's at once. Worked out from the time since the screen opened, so it's the same on every phone and TV.
import type { RoomView } from "../protocol";
import { pointsOf } from "../rules";

/** Points that go up together. */
export interface Step {
  /** The match's answers, or null in Unique. */
  said: string | null;
  times: number;
  /** Each player's points. */
  gains: Map<string, number>;
}

/** Before the first, so everyone sees where they were. */
const START_MS = 700;
/** Each step: its answer and points show, the numbers go up, then the rows change places. */
const SHOW_MS = 800;
const COUNT_MS = 900;
const MOVE_MS = 700;
const STEP_MS = SHOW_MS + COUNT_MS + MOVE_MS;

export function stepsOf(room: Pick<RoomView, "answers" | "settings">): Step[] {
  const scored = room.answers.filter((a) => a.times > 0);
  const gains = (ids: string[]) => new Map(ids.map((id) => [id, pointsOf(room.answers, id)]));
  if (!scored.length) return [];
  if (room.settings.mode === "unique") return [{ said: null, times: 1, gains: gains(scored.map((a) => a.playerId)) }];
  return [...new Set(scored.map((a) => a.group))]
    .map((group) => {
      const inIt = scored.filter((a) => a.group === group);
      // One of each answer, the one the others were matched with first.
      const answers = inIt.filter((a) => a.playerId === a.home).sort((a, b) => +(b.home === group) - +(a.home === group));
      return { said: answers.map((a) => a.text).join(", "), times: inIt.length, gains: gains(inIt.map((a) => a.playerId)) };
    })
    .sort((a, b) => a.times - b.times);
}

export const climbMs = (steps: Step[]) => START_MS + steps.length * STEP_MS;

/** Where the climb is after `ms`. */
export function climbAt(steps: Step[], ms: number) {
  const since = ms - START_MS;
  /** The step that's on (-1 before the first). The last stays on. */
  const step = since < 0 ? -1 : Math.min(Math.floor(since / STEP_MS), steps.length - 1);
  /** How much of a step's points are in, 0 to 1. */
  const part = (i: number) => {
    const t = Math.min(1, Math.max(0, (since - i * STEP_MS - SHOW_MS) / COUNT_MS));
    return 1 - (1 - t) ** 3;
  };
  const total = (id: string, share: (i: number) => number) => steps.reduce((sum, s, i) => sum + (s.gains.get(id) ?? 0) * share(i), 0);
  return {
    step,
    /** The points a player has got so far, going up. */
    points: (id: string) => Math.round(total(id, part)),
    /** The same, but only whole steps: what the places go by. */
    settled: (id: string) => total(id, (i) => Math.floor(part(i))),
    /** What to show as a player's "+36": from when their step's on. */
    gain: (id: string) => total(id, (i) => +(i <= step)),
  };
}
