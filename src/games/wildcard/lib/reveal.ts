// A room's reveal, the same on phones and the TV: each player's card flips, no answers first, then the lowest points
// up, so the best comes last. Everyone who named the same animal flips together. A wildcard gets a longer moment.
import { useEffect, useRef, useState } from "react";
import type { Answer, RoomView } from "../protocol";
import { MAX_ROUND_POINTS } from "../settings";
import { play } from "../../../lib/sound";

export interface FlipStep {
  playerIds: string[];
  animal: number | null;
  name: string | null;
  points: number;
}

/** Before the first card, each card, a wildcard's card, and after the last (milliseconds, at normal speed). */
const START_MS = 700;
const FLIP_MS = 1100;
const WILD_MS = 2400;
const END_MS = 1500;
/** How much faster the reveal plays when the host sets it to Faster. */
export const FAST = 2;

/** The order the cards flip in. */
export function revealSteps(answers: Answer[]): FlipStep[] {
  const steps = new Map<string, FlipStep>();
  for (const a of answers) {
    const key = a.animal == null ? "none" : String(a.animal);
    const step = steps.get(key) ?? { playerIds: [], animal: a.animal, name: a.name, points: a.points };
    step.playerIds.push(a.playerId);
    steps.set(key, step);
  }
  return [...steps.values()].sort(
    (a, b) =>
      (a.animal == null ? -1 : 0) - (b.animal == null ? -1 : 0) || a.points - b.points || (a.name ?? "").localeCompare(b.name ?? ""),
  );
}

const stepMs = (s: FlipStep) => (s.points >= MAX_ROUND_POINTS ? WILD_MS : FLIP_MS);

/** How long the reveal takes at normal speed: phones wait about this long for a TV to say it's done. */
export function revealMs(answers: Answer[]): number {
  return START_MS + revealSteps(answers).reduce((sum, s) => sum + stepMs(s), 0) + END_MS;
}

/** How many players named each animal (for "×2" on a card). */
export function sharedCounts(answers: Answer[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const a of answers) if (a.animal != null) counts.set(a.animal, (counts.get(a.animal) ?? 0) + 1);
  return counts;
}

/**
 * Plays the reveal: which players' cards have flipped, the one just flipped, and whether it's over. It follows the
 * host's Faster (read at every wait) and Skip. Worked out once when the reveal starts, so later room updates (someone
 * reconnecting) don't restart it. `sounds`: play a sound per card (the screen playing the room's sounds).
 */
export function useReveal(room: RoomView, sounds: boolean): { flipped: Set<string>; latest: string[]; allFlipped: boolean; done: boolean } {
  const [steps] = useState(() => revealSteps(room.answers));
  const [at, setAt] = useState(0);
  const [finished, setFinished] = useState(false);
  const speed = useRef(1);
  useEffect(() => {
    speed.current = room.revealFast ? FAST : 1;
  }, [room.revealFast]);
  const sound = useRef(sounds);
  useEffect(() => {
    sound.current = sounds;
  }, [sounds]);

  useEffect(() => {
    let cancelled = false;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms / speed.current));
    void (async () => {
      await wait(START_MS);
      for (const [i, step] of steps.entries()) {
        if (cancelled) return;
        setAt(i + 1);
        if (sound.current) {
          if (step.animal == null) play("notWord");
          else if (step.points >= MAX_ROUND_POINTS) play("hiddenWord");
          else play("word", { step: [10, 20, 35, 60].indexOf(step.points) + 2 });
        }
        await wait(stepMs(step));
      }
      if (cancelled) return;
      await wait(END_MS);
      if (!cancelled) setFinished(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [steps]);

  const done = finished || room.revealSkipped;
  const shown = done ? steps : steps.slice(0, at);
  return {
    flipped: new Set(shown.flatMap((s) => s.playerIds)),
    latest: !done && at > 0 ? steps[at - 1].playerIds : [],
    allFlipped: done || at >= steps.length,
    done,
  };
}

/** Each player's place before and after this round (1 first, ties sharing a place), for the standings' ▲ and ▼. */
export function places(room: RoomView): Map<string, { before: number; after: number; gained: number }> {
  const gained = new Map(room.answers.map((a) => [a.playerId, a.points]));
  const rank = (score: (id: string) => number) => {
    const scores = room.players.map((p) => score(p.id));
    return new Map(room.players.map((p, i) => [p.id, 1 + scores.filter((s) => s > scores[i]).length]));
  };
  const scoreOf = (id: string) => room.players.find((p) => p.id === id)?.score ?? 0;
  const after = rank(scoreOf);
  const before = rank((id) => scoreOf(id) - (gained.get(id) ?? 0));
  return new Map(room.players.map((p) => [p.id, { before: before.get(p.id)!, after: after.get(p.id)!, gained: gained.get(p.id) ?? 0 }]));
}
