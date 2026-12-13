// Ballpark scoring, shared by the browser and the room server.
import type { Question, Unit } from "./questions";

/**
 * How close a guess is, from 0 to 100.
 *
 * Closeness is proportional, not absolute:
 * - Percentages compare log-odds, so 2% vs 4% is a big miss but 47% vs 49% is tiny, and the same holds
 *   near 100% (95% vs 98% is a big claim).
 * - Everything else compares the ratio between guess and answer, so guessing double scores the same
 *   as guessing half.
 *
 * - Years compare how long ago they were (see signedDistance).
 * - Ordinals (places in a sequence, like the 16th president) compare how many places apart they are.
 *
 * score = 100 × e^(−d² / ln 2), where d is that distance. Being off by a factor of 2 scores 50,
 * about 25% off scores about 90, and a factor of 4 off scores about 6. `spread` makes that stricter for a
 * question most people roughly know (see Question.spread).
 *
 * Only a spot-on guess scores 100 (see isSpotOn); anything else tops out at 99.
 */
export function scoreGuess(guess: number, answer: number, unit: Unit, spread?: number): number {
  const d = signedDistance(guess, answer, unit, spread);
  if (d == null) return 0;
  if (isSpotOn(guess, answer, unit)) return 100;
  return Math.min(99, Math.round(100 * Math.exp((-d * d) / Math.LN2)));
}

/** How close counts as spot on: within 1.5% of the answer, enough for rounding (2.2 for 2.205, 28 for 28.35). */
const SPOT_ON = 0.015;

/** Whether a guess is the answer, give or take rounding. Years and places in a sequence must be exact. */
export function isSpotOn(guess: number, answer: number, unit: Unit): boolean {
  if (!Number.isFinite(guess)) return false;
  if (unit === "year" || unit === "ordinal") return Math.round(guess) === Math.round(answer);
  return Math.abs(guess - answer) <= Math.abs(answer) * SPOT_ON;
}

/**
 * How far off a guess is, on the scale the score uses: 0 is spot on, negative is too low, positive too high.
 * ±0.69 (ln 2) means off by a factor of 2, or by `spread` when it's given. Returns null for a guess that can't be
 * scored (like 0 for a count).
 */
export function signedDistance(guess: number, answer: number, unit: Unit, spread?: number): number | null {
  if (!Number.isFinite(guess)) return null;
  if (unit === "year") {
    // Years are compared by how long ago they were: 10 years off is a big miss for 1969 but a good
    // guess for 1096. Being off by 20% of the time since the event scores 50.
    const now = new Date().getUTCFullYear();
    const ago = (y: number) => Math.max(now - y, 0.5);
    return (-Math.log(ago(guess) / ago(answer)) * Math.LN2) / Math.log(1.2);
  }
  if (unit === "ordinal") {
    // Places in a sequence (like the 16th president): 3 places off scores 50, 1 place off about 93.
    return ((guess - answer) * Math.LN2) / 3;
  }
  // A question with a `spread` stretches the distance, so being off by that ratio counts as a factor of 2.
  const stretch = spread && spread > 1 ? Math.LN2 / Math.log(spread) : 1;
  if (unit === "percent") {
    const clamp = (p: number) => Math.min(Math.max(p, 0.05), 99.95) / 100;
    const logit = (p: number) => Math.log(p / (1 - p));
    return (logit(clamp(guess)) - logit(clamp(answer))) * stretch;
  }
  if (guess <= 0) return null;
  return Math.log(guess / answer) * stretch;
}

const MULTIPLIERS: Record<string, number> = {
  k: 1e3,
  thousand: 1e3,
  m: 1e6,
  mm: 1e6,
  mil: 1e6,
  million: 1e6,
  b: 1e9,
  bn: 1e9,
  billion: 1e9,
  t: 1e12,
  trillion: 1e12,
};

/**
 * Read what a player typed: "1,500", "1.5k", "2 million", "$150,000", "7%", "2.1x" all work.
 * Returns null when it isn't a usable number.
 */
export function parseGuess(text: string): number | null {
  const cleaned = text
    .toLowerCase()
    .replace(/[$,%×\s]/g, "")
    .replace(/x$/, "")
    .replace(/(km|meters?|years?|minutes?|mins?|hours?|mph|times)$/, "");
  const m = cleaned.match(/^(\d*\.?\d+)([a-z]*)$/);
  if (!m) return null;
  const value = Number(m[1]);
  const suffix = m[2];
  if (suffix && !(suffix in MULTIPLIERS)) return null;
  const result = value * (suffix ? MULTIPLIERS[suffix] : 1);
  return Number.isFinite(result) && result >= 0 ? result : null;
}

/**
 * Buttons under the guess box for big numbers, so phone players (whose number pad has no letters) don't
 * have to type every zero. Only for counts and dollars with an answer of 10,000 or more.
 */
export const SCALES = [
  ["thousand", 1e3],
  ["million", 1e6],
  ["billion", 1e9],
] as const;
export type Scale = (typeof SCALES)[number][0];

export const hasScales = (q: Pick<Question, "unit" | "answer">) => (q.unit === "dollars" || q.unit === "count") && q.answer >= 10_000;

/** True when the typed text already ends in a scale, like "3m" or "2 billion", so a scale button shouldn't apply too. */
export const hasTypedScale = (text: string) => /(\d|\s)(k|thousand|m|mm|mil|million|b|bn|billion|t|trillion)\s*$/i.test(text.trim());

/** The guess a player means: what they typed, times the scale button they pressed (if any). */
export function guessWithScale(text: string, scale: Scale | null): number | null {
  const value = parseGuess(text);
  if (value == null || !scale || hasTypedScale(text)) return value;
  return value * SCALES.find(([name]) => name === scale)![1];
}

/**
 * Commas in a typed number as it's typed ("500000" to "500,000"), so a missing or extra zero is easy to spot.
 * Anything that isn't a plain number ("3m", "2 billion") is left alone. `caret` is where the cursor is, and the
 * result says where it goes, so it stays by the same digit.
 */
export function withCommas(text: string, caret: number): { text: string; caret: number } {
  const m = text.match(/^([\d,]*)(\.\d*)?$/);
  if (!m) return { text, caret };
  const grouped = m[1].replace(/,/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (m[2] ?? "");
  // Count what's before the cursor without the commas, then find the same spot in the new text.
  let keep = text.slice(0, caret).replace(/,/g, "").length;
  let at = 0;
  while (keep > 0 && at < grouped.length) if (grouped[at++] !== ",") keep--;
  return { text: grouped, caret: at };
}

/** What goes before and after the guess box, and the input hint. */
export function unitAdornment(q: Pick<Question, "unit" | "countLabel">): { prefix?: string; suffix?: string } {
  switch (q.unit) {
    case "percent":
      return { suffix: "%" };
    case "dollars":
      return { prefix: "$" };
    case "times":
      return { suffix: "times" };
    case "km":
      return { suffix: "km" };
    case "years":
      return { suffix: "years" };
    case "meters":
      return { suffix: "meters" };
    case "minutes":
      return { suffix: "minutes" };
    case "hours":
      return { suffix: "hours" };
    case "mph":
      return { suffix: "mph" };
    case "year":
    case "ordinal":
      return {};
    case "count":
      return { suffix: q.countLabel };
  }
}

/** Show a number in its unit, e.g. "7%", "$1.07 million", "440,000 km", "2.1×". */
export function formatValue(value: number, unit: Unit, countLabel?: string): string {
  const num = (v: number) => {
    if (v >= 1e6) {
      const [scale, word] = v >= 1e12 ? [1e12, "trillion"] : v >= 1e9 ? [1e9, "billion"] : [1e6, "million"];
      return `${trim(v / scale, 3)} ${word}`;
    }
    return trim(v, v >= 100 ? 6 : 3);
  };
  switch (unit) {
    case "percent":
      return `${trim(value, 3)}%`;
    case "dollars":
      return `$${num(value)}`;
    case "times":
      return `${num(value)}×`;
    case "year":
      return String(Math.round(value));
    case "ordinal": {
      const n = Math.round(value);
      const r = n % 100;
      return `${n}${r >= 11 && r <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
    }
    case "count":
      return countLabel ? `${num(value)} ${countLabel}` : num(value);
    default:
      return `${num(value)} ${unit}`;
  }
}

function trim(v: number, sig: number): string {
  return new Intl.NumberFormat("en-US", { maximumSignificantDigits: sig }).format(v);
}
