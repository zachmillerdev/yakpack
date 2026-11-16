// Each guess, scored as an at-bat for the answer reveal (cosmetic: points are still the score). No guess in time, or a
// guess worth 0 points, is a strikeout; any other guess gets on base, further the closer it was.
import { formatValue } from "./scoring";
import type { Unit } from "./questions";

export type AtBat = "K" | "1B" | "2B" | "3B" | "HR";

export const AT_BATS: Record<AtBat, { tag: string; call: string }> = {
  K: { tag: "K", call: "Struck out" },
  "1B": { tag: "1B", call: "Single" },
  "2B": { tag: "2B", call: "Double!" },
  "3B": { tag: "3B", call: "Triple!" },
  HR: { tag: "HR", call: "Home run!" },
};

/** The at-bat for a guess and its points: K (no guess, or 0), 1B (1–49), 2B (50–89), 3B (90–99) or HR (100). */
export function atBat(guess: number | null, points: number): AtBat {
  if (guess == null || points <= 0) return "K";
  if (points >= 100) return "HR";
  if (points >= 90) return "3B";
  if (points >= 50) return "2B";
  return "1B";
}

const trim = (v: number) => formatValue(v, "times").replace("×", "");
/** "5.6", "12", "340": ratios to two significant figures. */
const ratioText = (v: number) => new Intl.NumberFormat("en-US", { maximumSignificantDigits: 2 }).format(v);

/**
 * How far off a guess was, in words: "Spot on", "Too high by 12%", "3.4× too low", "Too early by 5 years". Percentages
 * are compared by how many percent apart they are ("Too high by 5%" for 40% against 35%).
 */
export function howFarOff(guess: number, answer: number, unit: Unit): string {
  const diff = guess - answer;
  if (diff === 0) return "Spot on";
  const dir = diff > 0 ? "high" : "low";
  if (unit === "year") {
    const n = Math.abs(Math.round(diff));
    return n === 0 ? "Spot on" : `Too ${diff > 0 ? "late" : "early"} by ${n} ${n === 1 ? "year" : "years"}`;
  }
  if (unit === "ordinal") {
    const n = Math.abs(Math.round(diff));
    return n === 0 ? "Spot on" : `Too ${dir} by ${n}`;
  }
  if (unit === "percent") return `Too ${dir} by ${trim(Math.abs(diff))}%`;
  if (guess <= 0 || answer <= 0) return `Way too ${dir}`;
  const ratio = guess / answer;
  if (Math.abs(ratio - 1) < 0.005) return "Spot on";
  if (ratio >= 2) return `${ratioText(ratio)}× too high`;
  if (ratio <= 0.5) return `${ratioText(1 / ratio)}× too low`;
  return `Too ${dir} by ${Math.max(1, Math.round(Math.abs(ratio - 1) * 100))}%`;
}
