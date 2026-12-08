import { useLayoutEffect, useRef, type RefObject } from "react";
import type { PublicAnswer, PublicPlayer } from "../protocol";
import { PLAYER_COLORS } from "../protocol";
import styles from "./Pie.module.css";
import ui from "../../ballpark/components/ui.module.css";
import { middleCut } from "../middleCut";

interface Props {
  answers: PublicAnswer[];
  /** How many answers are still hidden (their sizes aren't known). */
  remaining: number;
  players: PublicPlayer[];
  /** The category is over: show the answers nobody found, in grey. */
  revealed?: boolean;
}

interface PieProps extends Props {
  /** A small pie (beside the answers on phones): no points written in the slices, as the list has them. */
  small?: boolean;
}

const R = 88; // slice radius, in a 200×200 box centred on (100, 100)

function point(angle: number, r: number): [number, number] {
  // 0 is 12 o'clock, going clockwise.
  return [100 + r * Math.sin(angle), 100 - r * Math.cos(angle)];
}

function slicePath(start: number, end: number): string {
  const [x1, y1] = point(start, R);
  const [x2, y2] = point(end, R);
  const large = end - start > Math.PI ? 1 : 0;
  return `M100 100 L${x1.toFixed(2)} ${y1.toFixed(2)} A${R} ${R} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
}

/**
 * The category as a pie. Found answers are slices sized by their points, in the color of whoever found them,
 * clockwise from 12 o'clock. The rest of the pie stays whole until the category is over, so it doesn't give away
 * how big the hidden answers are. Once it's over, every answer is its own slice.
 */
export default function Pie({ answers, remaining, players, revealed, small = false }: PieProps) {
  const colorOf = new Map(players.map((p) => [p.id, PLAYER_COLORS[p.color % PLAYER_COLORS.length]]));
  let angle = 0;
  const slices = answers.map((a, i) => {
    const start = angle;
    const sweep = (a.points / 100) * Math.PI * 2;
    angle += sweep;
    const [lx, ly] = point(start + sweep / 2, R * (sweep < 0.5 ? 0.72 : 0.62));
    const fill = a.foundBy ? (colorOf.get(a.foundBy) ?? "#999") : undefined;
    return { a, i, start, end: angle, sweep, lx, ly, fill };
  });

  // The hidden answers, as one undivided piece of pie.
  const rest = remaining > 0 ? Math.PI * 2 - angle : 0;
  const [qx, qy] = point(angle + rest / 2, rest > Math.PI * 1.9 ? 0 : R * 0.55);

  return (
    <svg className={styles.pie} viewBox="0 0 200 200" role="img" aria-label="Pie chart of the answers">
      <circle className={styles.crust} cx="100" cy="100" r={R + 6} />
      {rest > 0 &&
        (rest > Math.PI * 2 - 0.001 ? (
          <circle className={`${styles.slice} ${styles.empty}`} cx="100" cy="100" r={R} />
        ) : (
          <path className={`${styles.slice} ${styles.empty}`} d={slicePath(angle, Math.PI * 2)} />
        ))}
      {rest > 0.6 && (
        <text className={styles.rest} x={qx} y={qy} textAnchor="middle" dominantBaseline="central">
          ?
        </text>
      )}
      {slices.map(({ a, i, start, end, fill }) => (
        <path
          key={`${i}-${a.foundBy ?? ""}`}
          className={`${styles.slice} ${fill ? styles.found : revealed ? styles.missed : styles.empty}`}
          style={fill ? { fill } : undefined}
          d={slicePath(start, end)}
        />
      ))}
      {slices.map(({ a, i, sweep, lx, ly, fill }) =>
        sweep > 0.28 && !small ? (
          <text
            key={i}
            className={`${styles.points} ${fill ? (isLight(fill) ? styles.pointsOnLight : styles.pointsOnColor) : ""}`}
            x={lx}
            y={ly}
            textAnchor="middle"
            dominantBaseline="central"
          >
            {a.points}
          </text>
        ) : null,
      )}
    </svg>
  );
}

/** The answers as a list, in the same order as the pie, then a blank row for each answer still hidden. */
/**
 * `tv`: one line per answer, so 8 fit the TV screen: no finder names (the colours say who), and a value too long to
 * fit is cut short.
 */
export function AnswerList({ answers, remaining, players, revealed, tv = false }: Props & { tv?: boolean }) {
  const byId = new Map(players.map((p) => [p.id, p]));
  return (
    <ol className={`${styles.list} ${tv ? styles.oneLine : ""}`}>
      {answers.map((a) => {
        const finder = a.foundBy ? byId.get(a.foundBy) : undefined;
        const color = finder ? PLAYER_COLORS[finder.color % PLAYER_COLORS.length] : undefined;
        return (
          <li key={a.id} className={`${styles.row} ${a.foundBy ? styles.rowFound : revealed ? styles.rowMissed : ""}`}>
            <span className={styles.swatch} style={color ? { background: color } : undefined} aria-hidden="true" />
            <span className={styles.answer}>
              <span className={styles.label}>{a.label}</span>
              <span className={styles.value}>{a.valueText}</span>
            </span>
            {!tv && <span className={styles.by}>{finder ? finder.name : revealed && !a.foundBy ? "Nobody" : ""}</span>}
            <span className={styles.pts}>{a.points}</span>
          </li>
        );
      })}
      {Array.from({ length: remaining }, (_, i) => (
        <li key={`hidden-${i}`} className={styles.row}>
          <span className={styles.swatch} aria-hidden="true" />
          <span className={styles.answer}>
            <span className={styles.hidden}>?</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/**
 * The answers found so far, while a category's being played: points first, so the points, colors and names all line
 * up on the left, then how many are still to find. The newest find is highlighted. On wide screens the big pie sits
 * beside all this (Room); on phones a small pie sits in the top right corner and the answers wrap around it.
 */
export function PlayAnswers({
  answers,
  remaining,
  players,
  misses,
  newest,
}: Omit<Props, "revealed"> & {
  misses: string[];
  /** The answer (its id) or wrong guess (its label) from the latest guess, to highlight. */
  newest: { answer?: string; miss?: string };
}) {
  const byId = new Map(players.map((p) => [p.id, p]));
  const boxRef = useRef<HTMLDivElement>(null);
  useMiddleCuts(boxRef, answers.map((a) => a.label).join("\n"));
  return (
    <div className={styles.playAnswers} ref={boxRef}>
      <div className={styles.smallPie} data-small-pie>
        <Pie answers={answers} remaining={remaining} players={players} small />
      </div>
      <ol className={styles.found}>
        {answers.map((a) => {
          const finder = a.foundBy ? byId.get(a.foundBy) : undefined;
          const color = finder ? PLAYER_COLORS[finder.color % PLAYER_COLORS.length] : undefined;
          return (
            <li key={a.id} className={`${styles.foundRow} ${a.id === newest.answer ? styles.newest : ""}`}>
              <span className={styles.foundPts}>{a.points}</span>
              <span className={styles.swatch} style={color ? { background: color, borderColor: color } : undefined} aria-hidden="true" />
              <span className={styles.answer}>
                {/* The name as shown can be cut short (see useMiddleCuts), so screen readers get it whole. */}
                <span className={styles.label} data-full={a.label} aria-hidden="true">
                  {a.label}
                </span>
                <span className={ui.srOnly}>{a.label}</span>
                <span className={styles.value}>{a.valueText}</span>
              </span>
              {players.length > 1 && <span className={styles.by}>{finder?.name ?? ""}</span>}
            </li>
          );
        })}
        {remaining > 0 && (
          <li className={`${styles.toFindRow} ${answers.length ? "" : styles.toFindAll}`}>
            {answers.length ? `${remaining} more to find` : `${remaining} answers to find`}
          </li>
        )}
      </ol>
      <MissChips misses={misses} newest={newest.miss} />
    </div>
  );
}

/**
 * Phones: long names (like "Pirates of the Caribbean: The Curse of the Black Pearl") would make the list run off
 * the screen. Names beside the small pie get two lines at most and names under it one, with whole words cut from the
 * middle: "Pirates of the … Black Pearl". The ends of names are what tell answers apart, so the end is kept.
 * The names are cut in the page itself, after React has drawn them, as it takes measuring each row where it sits.
 */
function useMiddleCuts(boxRef: RefObject<HTMLDivElement | null>, labels: string) {
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const cut = () => {
      const spans = [...box.querySelectorAll<HTMLElement>("[data-full]")];
      for (const span of spans) span.textContent = span.dataset.full ?? "";
      const pie = box.querySelector<HTMLElement>("[data-small-pie]");
      // Wide screens: the small pie's hidden and every name has room.
      if (!pie || pie.offsetWidth === 0) return;
      const pieBottom = pie.getBoundingClientRect().bottom;
      for (const span of spans) {
        const lineHeight = parseFloat(getComputedStyle(span).lineHeight) || 18;
        const lines = span.getBoundingClientRect().top < pieBottom - 4 ? 2 : 1;
        const fits = (text: string) => {
          span.textContent = text;
          return span.offsetHeight <= lineHeight * (lines + 0.3);
        };
        span.textContent = middleCut(span.dataset.full ?? "", fits);
      }
    };
    cut();
    // Again when the width changes (turning the phone). Cutting changes only the height, so it doesn't loop.
    let width = box.offsetWidth;
    const watch = new ResizeObserver(() => {
      if (box.offsetWidth === width) return;
      width = box.offsetWidth;
      cut();
    });
    watch.observe(box);
    return () => watch.disconnect();
  }, [boxRef, labels]);
}

/** Wrong guesses so far this category, struck through, so nobody repeats them. */
export function MissChips({ misses, newest }: { misses: string[]; newest?: string }) {
  if (!misses.length) return null;
  return (
    <ul className={`${styles.chips} ${styles.missRow}`} aria-label="Wrong guesses">
      <li className={styles.missLabel} aria-hidden="true">
        Wrong
      </li>
      <MissChipItems misses={misses} newest={newest} />
    </ul>
  );
}

function MissChipItems({ misses, newest }: { misses: string[]; newest?: string }) {
  return (
    <>
      {misses.map((m) => (
        <li
          key={`miss-${m}`}
          className={`${styles.chip} ${styles.chipMiss} ${m === newest ? styles.chipNewest : ""}`}
          aria-label={`Wrong: ${m}`}
        >
          <span className={styles.chipLabel}>{m}</span>
        </li>
      ))}
    </>
  );
}

/** Whether a slice's color is light enough (the yellow) that its points read better in dark text than white. */
function isLight(hex: string): boolean {
  const m = hex.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return false;
  const [r, g, b] = m.slice(1).map((h) => {
    const c = parseInt(h, 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45;
}
