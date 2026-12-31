// A room's reveal, the same on phones and the TV: the garden starts as it stood before the round, then each player's flower
// grows by what they scored. No answers first, then the fewest points up, so the best comes last; everyone who named the
// same woman grows together. Then the flowers move into their new order.
import { useEffect, useRef, useState } from "react";
import type { Answer, PublicPlayer } from "../protocol";
import { TIERS } from "../settings";
import { play } from "../../../lib/sound";

export interface GrowStep {
  playerIds: string[];
  points: number;
}

/** Before the first flower, each one, a hidden gem's (it has further to grow), and the move into the new order. */
const START_MS = 700;
const GROW_MS = 1000;
const GEM_MS = 1700;
export const MOVE_MS = 700;

const GEM = TIERS[4].points;

/** The order the flowers grow in. */
export function growSteps(answers: Answer[]): GrowStep[] {
  const steps = new Map<number, GrowStep & { name: string }>();
  for (const { playerId, named } of answers) {
    const key = named?.woman ?? 0;
    const step = steps.get(key) ?? { playerIds: [], points: named?.points ?? 0, name: named?.name ?? "" };
    step.playerIds.push(playerId);
    steps.set(key, step);
  }
  return [...steps.values()]
    .sort((a, b) => a.points - b.points || a.name.localeCompare(b.name))
    .map(({ playerIds, points }) => ({ playerIds, points }));
}

const stepMs = (s: GrowStep) => (s.points >= GEM ? GEM_MS : GROW_MS);

/** How long the reveal takes: phones wait about this long for a TV to say it's done. */
export function revealMs(answers: Answer[]): number {
  return START_MS + growSteps(answers).reduce((sum, s) => sum + stepMs(s), 0) + MOVE_MS;
}

/**
 * Plays the reveal: whose flowers have grown, and once they all have, that they're in their new order. Worked out once when
 * it starts, so later room updates (someone reconnecting) don't restart it. `sounds`: on the screen showing the garden.
 */
export function useReveal(answers: Answer[], sounds: boolean): { grown: Set<string>; moved: boolean } {
  const [steps] = useState(() => growSteps(answers));
  const [at, setAt] = useState(0);
  const sound = useRef(sounds);
  useEffect(() => {
    sound.current = sounds;
  }, [sounds]);
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    let ms = START_MS;
    steps.forEach((step, i) => {
      timers.push(
        setTimeout(() => {
          setAt(i + 1);
          if (!sound.current) return;
          if (!step.points) play("notWord");
          else if (step.points >= GEM) play("hiddenWord");
          else play("word", { step: TIERS.findIndex((t) => t.points === step.points) + 2 });
        }, ms),
      );
      ms += stepMs(step);
    });
    timers.push(setTimeout(() => setAt(steps.length + 1), ms));
    return () => timers.forEach(clearTimeout);
  }, [steps]);
  return { grown: new Set(steps.slice(0, at).flatMap((s) => s.playerIds)), moved: at > steps.length };
}

/** One flower: its player, how it stood before this round, what they named, and its places (0 first) before and after. */
export interface Plant {
  player: PublicPlayer;
  before: number;
  named: Answer["named"];
  from: number;
  to: number;
}

/**
 * The garden, in its new order (ties stay as they were). `full`: the points of a flower as tall as the garden, the same
 * through a round and its reveal, whatever anyone scored: room for the leader to name a hidden gem.
 */
export function plants(players: PublicPlayer[], answers: Answer[]): { plants: Plant[]; full: number } {
  const named = new Map(answers.map((a) => [a.playerId, a.named]));
  const all = players.map((player) => {
    const answer = named.get(player.id) ?? null;
    return { player, named: answer, before: player.score - (answer?.points ?? 0) };
  });
  const was = [...all].sort((a, b) => b.before - a.before);
  const now = [...was].sort((a, b) => b.player.score - a.player.score);
  return {
    plants: now.map((p, to) => ({ ...p, from: was.indexOf(p), to })),
    full: GEM + Math.max(0, ...all.map((p) => p.before)),
  };
}

/** Each player's place, 1 first, ties sharing one. */
export const placeOf = (players: PublicPlayer[], p: PublicPlayer): number => 1 + players.filter((o) => o.score > p.score).length;
