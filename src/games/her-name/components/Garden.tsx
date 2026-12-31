import type { ScoreCounts } from "../../../lib/daily/daily";
import { garden, type Flower } from "../lib/garden";
import type { Standing } from "../lib/standing";
import styles from "../HerName.module.css";

const WIDTH = 300;
const HEIGHT = 128;
/** The ground, and how high a flower stands above it. */
const GROUND = 114;
const SHORT = 13;
const TALL = 77;
const PETALS = [0, 1, 2, 3, 4].map((i) => (i * 2 * Math.PI) / 5 - Math.PI / 2);

/** Everyone's Name them all lists as flowers, yours the bright one: a sprout until you've named someone. */
export default function Garden({ count, others }: { count: number; others: ScoreCounts }) {
  const flowers = garden(count, others);
  const few = flowers.length < 10;
  const edge = few ? 42 : 18;
  const gap = flowers.length > 1 ? (WIDTH - edge * 2) / (flowers.length - 1) : 0;
  const at = (i: number) => (flowers.length > 1 ? edge + gap * i : WIDTH / 2);
  const drawn = flowers.map((f, i) => ({ f, x: at(i) }));
  // Yours last, over its neighbours. (Always in the same order here, so the others only slide.)
  drawn.sort((a, b) => Number(a.f.kind === "you") - Number(b.f.kind === "you") || a.f.key.localeCompare(b.f.key));
  return (
    <svg className={styles.garden} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
      {drawn.map(({ f, x }) => (
        <Plant key={f.key} flower={f} x={x} few={few} sprout={f.kind === "you" && !count} />
      ))}
      <path className={styles.ground} d={`M0,${GROUND}Q${WIDTH / 2},${GROUND - 8} ${WIDTH},${GROUND}V${HEIGHT + 2}H0Z`} />
    </svg>
  );
}

/** Its stem runs on below the ground, which covers it, so growing is only moving up. */
function Plant({ flower, x, few, sprout }: { flower: Flower; x: number; few: boolean; sprout: boolean }) {
  const you = flower.kind === "you";
  const up = sprout ? SHORT : SHORT + (TALL - SHORT) * flower.height;
  const r = you ? (few ? 10 : 8.5) : few ? 8.5 : 5.6;
  return (
    <g className={`${styles.plant} ${styles[flower.kind]}`} style={{ transform: `translate(${x}px, ${GROUND - up}px)` }}>
      <path className={styles.stem} d={`M0,0V${TALL}`} strokeWidth={you || few ? 3 : 2} />
      {sprout ? (
        <path className={styles.leaf} d="M0,1q-3,-10 -12,-9q1,9 12,9q11,0 12,-9q-9,-1 -12,9" />
      ) : (
        <>
          {PETALS.map((t) => (
            <circle key={t} className={styles.petal} cx={Math.cos(t) * r * 0.75} cy={Math.sin(t) * r * 0.75} r={r * 0.62} />
          ))}
          <circle className={styles.middle} r={r * 0.42} />
        </>
      )}
      {you && (
        // Kept inside the picture at the ends.
        <g transform={`translate(${Math.min(WIDTH - 19, Math.max(19, x)) - x} ${sprout ? -14 : -r * 1.5 - 2})`}>
          <rect className={styles.youTag} x="-18" y="-19" width="36" height="19" rx="9.5" />
          <text className={styles.youText} y="-5.5" textAnchor="middle">
            You
          </text>
        </g>
      )}
    </g>
  );
}

/** Under the garden: where you are, and the next one to pass. */
export function GardenFoot({ left, gap }: { left: string[]; gap: Standing["gap"] }) {
  const [strong, ...rest] = left;
  return (
    <p className={styles.gardenFoot}>
      <span>
        <b>{strong}</b> {rest.join(" ")}
      </span>
      {gap && (
        <span>
          <b>
            {gap.names.toLocaleString()}
            {gap.label.startsWith("ahead") ? "" : " more"}
          </b>{" "}
          {gap.label}
        </span>
      )}
    </p>
  );
}
