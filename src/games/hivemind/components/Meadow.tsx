// What's behind every Hivemind screen, on phones and on a TV: a meadow with a hive, and now and then a bee that comes out,
// sips from a flower and flies home. All of it's behind the cards and the text, and nothing in it can be tapped.
import { type CSSProperties, useEffect, useRef } from "react";
import { flight, type Point } from "../lib/flight";
import { Bee } from "./Bees";
import bees from "./Bees.module.css";
import styles from "./Meadow.module.css";

/** Before the first visit, and between two. */
const FIRST_MS = 6_000;
const EVERY_MS = 30_000;
const FLY_MS = 2_600;
const SIP_MS = 2_600;

const CREAM = "#fff8e6";
const CORAL = "#f58a5b";
const AMBER = "#ffb12e";
const PINK = "#f2a0a0";

/** Where a flower shows: everywhere, only on a computer (at the sides, clear of the buttons), anywhere but there, or only on a TV. */
type Where = "all" | "desktop" | "middle" | "tv";
/** From the left (%), how far up the hill (0 to 1), its size, its stem's length, its colour, where it shows. */
const FLOWERS: [x: number, up: number, size: number, stem: number, color: string, where: Where][] = [
  [2, 0.6, 1.05, 36, CORAL, "middle"],
  [10.5, 0.2, 0.95, 34, CREAM, "desktop"],
  [14.5, 0.6, 1, 36, CORAL, "desktop"],
  [17, 0.2, 0.95, 32, CREAM, "tv"],
  [22, 0.8, 1, 38, PINK, "tv"],
  [27, 0.4, 1.05, 33, CORAL, "middle"],
  [32, 0.7, 0.9, 30, CREAM, "tv"],
  [37, 0.6, 1.1, 36, PINK, "middle"],
  [43, 0.1, 0.95, 32, CORAL, "tv"],
  [49, 0.8, 1.1, 39, AMBER, "middle"],
  [55, 0.2, 0.9, 33, PINK, "tv"],
  [62, 0.3, 1, 34, PINK, "middle"],
  [68, 0.7, 0.95, 31, CREAM, "tv"],
  [74, 0.7, 1, 34, CREAM, "middle"],
  [79, 0.1, 1.05, 32, AMBER, "tv"],
  [87, 0.2, 1, 31, CREAM, "all"],
  [91, 0.8, 1.05, 38, PINK, "desktop"],
  [91, 0.8, 1.05, 38, PINK, "tv"],
  [95, 0.7, 1, 35, CORAL, "all"],
];
const WHERE: Record<Where, string> = { all: "", desktop: styles.desktop!, middle: styles.middle!, tv: styles.onTv! };
const PETALS = [0, 60, 120, 180, 240, 300];

function Flower({ stem, color }: { stem: number; color: string }) {
  return (
    <svg className={styles.sway} viewBox="-14 -56 28 62" aria-hidden="true">
      <path
        d={`M0 6Q2 ${-stem / 2} 0 ${-stem}M1 ${-stem * 0.35}q8-2 10-9`}
        fill="none"
        stroke="#7c8436"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <g transform={`translate(0 ${-stem})`} fill={color}>
        {PETALS.map((turn) => (
          <ellipse key={turn} cy="-6.5" rx="4" ry="6" transform={`rotate(${turn})`} />
        ))}
        <circle r="3.8" fill="#8a4b12" data-middle />
      </g>
    </svg>
  );
}

const Cloud = ({ className }: { className: string | undefined }) => (
  <svg className={`${styles.cloud} ${className}`} viewBox="-14 -40 86 42" aria-hidden="true">
    <path d="M0 0c-16 0-18-20-2-22 2-18 28-20 34-6 14-8 30 2 26 14 14 0 14 14 2 14z" fill="#fff7de" />
  </svg>
);

/** A hill as wide as the screen: 100 × 100, stretched. */
const Hill = ({ className, d }: { className: string | undefined; d: string }) => (
  <svg className={`${styles.hill} ${className}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <path d={d} />
  </svg>
);

/** One visit after another, for as long as the meadow's there. */
function useVisits() {
  const meadow = useRef<HTMLDivElement>(null);
  const visitor = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const [field, bee] = [meadow.current!, visitor.current!];
    const less = window.matchMedia("(prefers-reduced-motion: reduce)");
    // (An old TV's browser may not have it.)
    if (typeof bee.animate !== "function") return;
    let timer = 0;
    let gone = false;
    let last: Element | null = null;
    const running = new Set<Animation>();
    const run = async (el: Element, frames: Keyframe[], options: KeyframeAnimationOptions) => {
      const animation = el.animate(frames, options);
      running.add(animation);
      // Not `finished`, which old browsers don't have.
      await new Promise((done) => (animation.onfinish = animation.oncancel = done));
      running.delete(animation);
    };

    const visit = async () => {
      const area = field.getBoundingClientRect();
      const middle = (el: Element): Point => {
        const r = el.getBoundingClientRect();
        return [r.left + r.width / 2 - area.left, r.top + r.height / 2 - area.top];
      };
      const door = middle(field.querySelector("[data-door]")!);
      // The nearer ones that show, and not the same one twice in a row.
      const near = [...field.querySelectorAll("[data-flower]")].filter((f) => {
        const away = middle(f)[0] - door[0];
        return f.getClientRects().length && away > area.width * 0.06 && away < area.width * (area.width < 680 ? 0.62 : 0.4) && f !== last;
      });
      const flower = near[Math.floor(Math.random() * near.length)];
      if (!flower) return;
      last = flower;
      const stem = flower.firstElementChild as SVGElement;
      // Holds still while it's visited, so the bee stays on it.
      stem.style.animationPlayState = "paused";
      const size = bee.offsetWidth;
      const [x, y] = middle(flower.querySelector("[data-middle]")!);
      /** Where the bee's own box goes for its feet to be here. */
      const feet = ([px, py]: Point): Point => [px - size / 2, py - size * 0.82];
      const [across, high, top] = [x - door[0], size * 2.2, Math.min(door[1], y)];
      const out: Point[] = [
        door,
        [door[0] + across * 0.25, top - high],
        [door[0] + across * 0.6, y - high * 0.75],
        [x - size / 2, y - high * 0.35],
        [x, y],
      ];
      const home: Point[] = [
        [x, y],
        [x - across * 0.2, y - high * 0.8],
        [door[0] + across * 0.3, top - high * 0.9],
        [door[0] + size / 3, door[1] - size / 3],
        door,
      ];
      const inner = bee.firstElementChild!;
      const fly = (points: Point[], easing: string, fade: Keyframe[]) => {
        bee.classList.add(bees.flying!);
        return Promise.all([
          run(bee, flight(points.map(feet)), { duration: FLY_MS, easing, fill: "forwards" }),
          run(inner, fade, { duration: FLY_MS, fill: "forwards" }),
        ]);
      };

      await fly(out, "cubic-bezier(0.35, 0.1, 0.3, 1)", [{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1 }]);
      if (!gone) {
        bee.classList.remove(bees.flying!);
        // The flower dips under it, and it takes three sips.
        const dip = `translateY(${size * 0.14}px)`;
        const down = (turn = ""): Keyframe[] => [
          { transform: "none" },
          { transform: dip + turn, offset: 0.12 },
          ...(turn ? [0.3, 0.45, 0.6, 0.75].map((offset, i) => ({ transform: dip + (i % 2 ? turn : " rotate(3deg)"), offset })) : []),
          { transform: dip, offset: 0.9 },
          { transform: "none" },
        ];
        const options = { duration: SIP_MS, easing: "ease-in-out" };
        await Promise.all([run(flower, down(), options), run(inner, down(" rotate(14deg)"), options)]);
      }
      stem.style.animationPlayState = "";
      if (!gone) await fly(home, "ease-in-out", [{ opacity: 1 }, { opacity: 1, offset: 0.9 }, { opacity: 0 }]);
      bee.classList.remove(bees.flying!);
    };

    const later = (ms: number) => {
      timer = window.setTimeout(async () => {
        if (!less.matches && !document.hidden) await visit();
        if (!gone) later(EVERY_MS);
      }, ms);
    };
    later(FIRST_MS);
    return () => {
      gone = true;
      clearTimeout(timer);
      for (const animation of running) animation.cancel();
    };
  }, []);
  return { meadow, visitor };
}

export default function Meadow({ tv = false }: { tv?: boolean }) {
  const { meadow, visitor } = useVisits();
  return (
    <div ref={meadow} className={`${styles.meadow} ${tv ? styles.tv : ""}`} aria-hidden="true">
      <span className={styles.sun} />
      <Cloud className={styles.left} />
      <Cloud className={styles.right} />
      <Hill className={styles.far} d="M0 100V27C25-3 40 45 60 27S90-3 100 21V100z" />
      <Hill className={styles.mid} d="M0 100V58C25 86 40 41 60 58S90 86 100 64V100z" />
      <svg className={styles.hive} viewBox="-28 -42 56 50">
        <g stroke="#33230f" strokeWidth="2.4" strokeLinejoin="round">
          <path d="M-24 6c-6-14 0-20 3-22-2-12 6-16 8-17 2-9 24-9 26 0 2 1 10 5 8 17 3 2 9 8 3 22z" fill="#ffc221" />
          <path d="M-21-16h42M-13-33h26" fill="none" />
          <path d="M-6 6v-6a6 6 0 0 1 12 0v6z" fill="#33230f" data-door />
        </g>
      </svg>
      <Hill className={styles.near} d="M0 100V82C25 66 40 92 60 82S90 66 100 79V100z" />
      {FLOWERS.map(([x, up, size, stem, color, where]) => (
        <span
          key={`${x} ${where}`}
          data-flower
          className={`${styles.flower} ${WHERE[where]}`}
          style={{ left: `${x}%`, "--up": up, "--size": size, "--late": `${(x * -0.7) % 5}s` } as CSSProperties}
        >
          <Flower stem={stem} color={color} />
        </span>
      ))}
      <span ref={visitor} className={styles.visitor}>
        <span className={styles.visitorIn}>
          <Bee />
        </span>
      </span>
    </div>
  );
}
