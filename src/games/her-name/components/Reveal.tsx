import { useEffect, useRef, useState } from "react";
import type { TierIndex } from "../settings";
import { TierBadge } from "./NamingBox";
import game from "../HerName.module.css";
import styles from "./Reveal.module.css";

interface Props {
  /** The round's category. */
  title?: string;
  /** Who you named, or why there's nobody. */
  name: string;
  /** What she scored, or null for no answer. */
  tier: TierIndex | null;
  /** Say the level's name too ("household name"). */
  named: boolean;
  /** Your points before this round, and with it. */
  before: number;
  after: number;
  /** The badge has stopped: her heart can show in the top bar, which would give it away before. */
  onLanded: () => void;
}

/** When the badge appears, how long it stays on each level (longer the higher it gets), and the beat before it lands. */
const START = 460;
const step = (level: number) => 330 + level * 115;
const LAND = 160;

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A round's answer: her name, then the badge climbs a level at a time from +10 and stops at hers, and your points go up. */
export default function Reveal({ title, name, tier, named, before, after, onLanded }: Props) {
  /** The level the badge is on: null before it appears. */
  const [level, setLevel] = useState<TierIndex | null>(null);
  const [landed, setLanded] = useState(false);
  const done = useRef(onLanded);
  useEffect(() => {
    done.current = onLanded;
  });

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const land = () => {
      setLevel(tier);
      setLanded(true);
      done.current();
    };
    if (tier === null || calm()) timers.push(setTimeout(land));
    else {
      let at = START;
      for (let i = 0; i <= tier; i++) {
        timers.push(setTimeout(() => setLevel(i as TierIndex), at));
        if (i < tier) at += step(i);
      }
      timers.push(setTimeout(land, at + LAND));
    }
    return () => timers.forEach(clearTimeout);
  }, [tier]);

  return (
    <>
      <span className={game.kicker}>{title}</span>
      <h2 className={`${game.herName} ${styles.name}`}>{name}</h2>
      {tier !== null && (
        <div className={styles.stage}>
          {level !== null && (
            // A new element each time, so its pop plays again.
            <span key={landed ? "landed" : level} className={landed ? styles.land : styles.step} aria-hidden={!landed}>
              <TierBadge tier={level} named={landed ? named : false} plain={!landed} />
            </span>
          )}
        </div>
      )}
      <SoFar from={before} to={after} go={landed} />
    </>
  );
}

/** Your points so far, counting up to the new total once the badge lands. */
function SoFar({ from, to, go }: { from: number; to: number; go: boolean }) {
  const [points, setPoints] = useState(from);
  useEffect(() => {
    if (!go || from === to) return;
    const start = performance.now();
    const ms = calm() ? 1 : 500;
    let frame = requestAnimationFrame(function count(now) {
      const p = Math.min(1, Math.max(0, now - start) / ms);
      setPoints(Math.round(from + (to - from) * (1 - (1 - p) ** 3)));
      if (p < 1) frame = requestAnimationFrame(count);
    });
    return () => cancelAnimationFrame(frame);
  }, [go, from, to]);
  return (
    <p className={game.soFar}>
      <b className={`${styles.points} ${go && from !== to ? styles.land : ""}`}>{points}</b> points so far
    </p>
  );
}
