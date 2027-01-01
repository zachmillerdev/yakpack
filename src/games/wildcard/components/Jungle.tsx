// The jungle at night behind every Wildcard screen: leaves along the bottom, and eyes that blink in the dark. When a
// wildcard turns face up, the leaves rustle and every eye opens. Only ever eyes: an animal you could name would be an
// answer. For decoration only, so it's hidden from screen readers and never in the way of a tap.
import { useEffect, useState, type CSSProperties } from "react";
import { onWake } from "../lib/wake";
import { stillMotion } from "./roomParts";
import styles from "./Jungle.module.css";

/** How long the eyes stay wide open. */
const AWAKE_MS = 2600;

const DARK = "#0f3527";
const MID = "#1c5b43";
const LIGHT = "#26714f";
const RIB = "#124031";
const THICKET = "#0b271d";

const VEINS = [1, 2, 3, 4, 5, 6, 7]
  .map((i) => {
    const y = -14 * i - 6;
    const w = (17 * Math.sin((Math.PI * (i + 0.6)) / 9.2)).toFixed(1);
    return `M0 ${y}L${w} ${y - 9}M0 ${y}L-${w} ${y - 9}`;
  })
  .join("");

/** A palm's leaflets, down both sides of its curved stem. */
const LEAFLETS = Array.from({ length: 11 }, (_, n) => {
  const t = (n + 1) / 11.5;
  const x = 8 * t * (1 - t) + 34 * t * t;
  const y = -120 * t * (1 - t) - 104 * t * t;
  const stem = -90 + Math.atan2(34 * t + 4, 60 + 44 * t) * 57;
  const long = (n < 2 ? 23 + n * 5 : 36) * (1.12 - t * 0.62);
  return [-1, 1].map((side) => ({
    rx: long / 2,
    at: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(stem + side * (58 - t * 24)).toFixed(1)})`,
  }));
}).flat();

const LEAVES = {
  banana: {
    box: "-60 -130 120 130",
    draw: (color: string) => (
      <>
        <path d="M0 0C-26-28-25-88 0-128C25-88 26-28 0 0Z" fill={color} />
        <path d={`M0 4V-120${VEINS}`} stroke={RIB} strokeWidth="1.6" fill="none" strokeLinecap="round" />
      </>
    ),
  },
  palm: {
    box: "-45 -125 120 125",
    draw: (color: string) => (
      <>
        <path d="M0 0Q4-60 34-104" stroke={color} strokeWidth="3" fill="none" />
        {LEAFLETS.map(({ rx, at }) => (
          <ellipse key={at} cx={rx} rx={rx} ry="4" fill={color} transform={at} />
        ))}
      </>
    ),
  },
  monstera: {
    box: "-55 -110 110 122",
    draw: (color: string) => (
      <>
        <path d="M0-8C-14 6-46-4-44-36C-42-66-16-80 0-96C16-80 42-66 44-36C46-4 14 6 0-8Z" fill={color} />
        <path
          d="M-48-22L-22-26M-46-44L-20-42M-34-66L-14-56M48-22L22-26M46-44L20-42M34-66L14-56"
          stroke={THICKET}
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path d="M0 14V-84" stroke={RIB} strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  },
};

/**
 * Where something shows: everywhere, on phones only, on anything wider (a TV too), only on a TV, only on a computer (at
 * the sides, clear of the buttons), or anywhere but there.
 */
type Where = "all" | "phone" | "wide" | "tv" | "desktop" | "middle";
const WHERE: Record<Where, string> = {
  all: "",
  phone: styles.phone!,
  wide: styles.wide!,
  tv: styles.onTv!,
  desktop: styles.desktop!,
  middle: styles.middle!,
};
interface Leaf {
  kind: keyof typeof LEAVES;
  /** Its middle across the screen (%), and its foot above the bottom and its width (in --u). */
  x: number;
  y: number;
  w: number;
  turn: number;
  color: string;
  where?: Where;
}

const BEHIND: Leaf[] = [
  { kind: "palm", x: 6, y: 40, w: 130, turn: -6, color: DARK },
  { kind: "banana", x: 18, y: 30, w: 110, turn: 8, color: DARK },
  { kind: "banana", x: 36, y: 10, w: 96, turn: -6, color: DARK, where: "wide" },
  { kind: "palm", x: 64, y: 8, w: 104, turn: 4, color: DARK, where: "wide" },
  { kind: "banana", x: 83, y: 26, w: 104, turn: -9, color: DARK, where: "middle" },
  { kind: "palm", x: 94, y: 44, w: 130, turn: -10, color: DARK },
];
const IN_FRONT: Leaf[] = [
  { kind: "monstera", x: 1, y: -16, w: 84, turn: -14, color: MID },
  { kind: "banana", x: 19, y: -34, w: 92, turn: 14, color: LIGHT, where: "middle" },
  { kind: "banana", x: 13, y: -54, w: 84, turn: 10, color: LIGHT, where: "desktop" },
  { kind: "monstera", x: 33, y: -34, w: 58, turn: 8, color: LIGHT },
  { kind: "palm", x: 48, y: -46, w: 96, turn: -4, color: MID, where: "wide" },
  { kind: "monstera", x: 59, y: -34, w: 64, turn: -10, color: LIGHT, where: "wide" },
  { kind: "banana", x: 66, y: -52, w: 80, turn: -12, color: MID },
  { kind: "monstera", x: 81, y: -26, w: 78, turn: 10, color: LIGHT, where: "middle" },
  { kind: "monstera", x: 87, y: -38, w: 66, turn: 8, color: LIGHT, where: "desktop" },
  { kind: "palm", x: 97, y: -20, w: 108, turn: -10, color: MID },
];

interface Eyes {
  x: number;
  y: number;
  w: number;
  color: string;
  /** Shut much of the time, so they come and go. */
  shy?: boolean;
  /** Pupils like a cat's. */
  slit?: boolean;
  where?: Where;
}
const YELLOW = "#ffe27a";
const GREEN = "#c8ef8c";
const ORANGE = "#ffb76b";
const EYES: Eyes[] = [
  { x: 17, y: 72, w: 30, color: YELLOW, where: "phone" },
  { x: 40, y: 36, w: 20, color: GREEN, shy: true, where: "phone" },
  { x: 54, y: 20, w: 17, color: ORANGE, shy: true, where: "phone" },
  { x: 72, y: 50, w: 24, color: YELLOW, slit: true, where: "phone" },
  { x: 11, y: 62, w: 30, color: YELLOW, where: "wide" },
  { x: 14.5, y: 70, w: 17, color: ORANGE, shy: true, where: "desktop" },
  { x: 18, y: 74, w: 17, color: ORANGE, shy: true, where: "tv" },
  { x: 25, y: 44, w: 20, color: GREEN, shy: true, where: "tv" },
  { x: 37, y: 30, w: 20, color: YELLOW, where: "tv" },
  { x: 43.5, y: 28, w: 17, color: ORANGE, shy: true, where: "tv" },
  { x: 61.5, y: 31, w: 24, color: GREEN, shy: true, where: "tv" },
  { x: 72.5, y: 46, w: 24, color: YELLOW, slit: true, where: "tv" },
  { x: 81.5, y: 72, w: 26, color: ORANGE, where: "tv" },
  { x: 89, y: 60, w: 19, color: GREEN, shy: true, where: "wide" },
  { x: 86.5, y: 74, w: 24, color: YELLOW, slit: true, where: "desktop" },
];

const FIREFLIES: { x: number; y: number; where: Where }[] = [
  { x: 18, y: 130, where: "middle" },
  { x: 55, y: 96, where: "middle" },
  { x: 84, y: 150, where: "middle" },
  { x: 12, y: 130, where: "desktop" },
  { x: 91, y: 150, where: "desktop" },
];

/** `late` starts each one's animation at its own point, so they don't all move together. */
const place = (at: { x: number; y: number; w?: number; turn?: number }, late: number) =>
  ({
    left: `${at.x}%`,
    "--y": at.y,
    "--w": at.w,
    "--turn": at.turn && `${at.turn}deg`,
    "--late": `${-late.toFixed(1)}s`,
  }) as CSSProperties;

const Leaves = ({ leaves }: { leaves: Leaf[] }) =>
  leaves.map((leaf, i) => (
    <span key={i} className={`${styles.leaf} ${WHERE[leaf.where ?? "all"]}`} style={place(leaf, (i * 1.7) % 5)}>
      <span className={styles.rustle}>
        <svg className={styles.sway} viewBox={LEAVES[leaf.kind].box}>
          {LEAVES[leaf.kind].draw(leaf.color)}
        </svg>
      </span>
    </span>
  ));

export default function Jungle({ tv = false }: { tv?: boolean }) {
  const [awake, setAwake] = useState(false);
  useEffect(() => {
    let sleep: ReturnType<typeof setTimeout> | undefined;
    const stop = onWake(() => {
      if (stillMotion()) return;
      clearTimeout(sleep);
      setAwake(true);
      sleep = setTimeout(() => setAwake(false), AWAKE_MS);
    });
    return () => {
      stop();
      clearTimeout(sleep);
    };
  }, []);

  return (
    <div
      className={`${styles.jungle} ${tv ? styles.tv : ""} ${awake ? styles.awake : ""}`}
      aria-hidden="true"
      data-jungle={awake ? "awake" : "asleep"}
    >
      <Leaves leaves={BEHIND} />
      <svg className={styles.thicket} viewBox="0 0 400 100" preserveAspectRatio="none">
        <path
          d="M0 100V34Q16 8 40 22Q58 2 84 26Q108 22 122 50Q150 42 168 58Q196 48 222 60Q246 44 270 54Q288 22 314 28Q338 4 360 20Q386 6 400 32V100Z"
          fill={THICKET}
        />
      </svg>
      {EYES.map((e, i) => (
        <span key={i} className={`${styles.eyes} ${WHERE[e.where ?? "all"]}`} style={place(e, (i * 3.7) % 11)}>
          <span className={styles.pop}>
            <span className={`${styles.lids} ${e.shy ? styles.shy : ""}`}>
              <svg viewBox="-18 -9 36 18">
                <circle cx="-9" r="7" fill={e.color} />
                <circle cx="9" r="7" fill={e.color} />
              </svg>
              <svg className={styles.look} viewBox="-18 -9 36 18">
                {[-9, 9].map((x) => (
                  <g key={x}>
                    <ellipse cx={x} rx={e.slit ? 1.8 : 3.4} ry={e.slit ? 5 : 3.4} fill="#141c12" />
                    <circle cx={x + 1.4} cy="-1.8" r="1.1" fill="#fff" />
                  </g>
                ))}
              </svg>
            </span>
          </span>
        </span>
      ))}
      <Leaves leaves={IN_FRONT} />
      {FIREFLIES.map((f, i) => (
        <i key={i} className={`${styles.firefly} ${WHERE[f.where]}`} style={place(f, i * 4)} />
      ))}
    </div>
  );
}
