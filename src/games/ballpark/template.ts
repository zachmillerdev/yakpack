// Shared pieces for generated questions (see generated.ts and formulas.ts).
import type { Question } from "./questions";
import { formatValue } from "./scoring";
import type { Unit } from "./questions";

export interface Template {
  /** Start of the question ids this template makes, like "iq:". */
  prefix: string;
  /** Chance that any one question in a game uses this template. */
  share: number;
  /** A random setup for one question, as text that goes after the prefix in its id (like "130" or "10000_7_40"). */
  random: (rand: () => number) => string;
  /** The question for a setup, or undefined if the setup isn't valid. */
  build: (param: string, id: string) => Question | undefined;
}

export function choose<T>(rand: () => number, xs: readonly T[]): T {
  return xs[Math.floor(rand() * xs.length)];
}

/** "10000_7_40" → [10000, 7, 40]. Returns undefined unless it's exactly `count` numbers. */
export function parseParams(param: string, count: number): number[] | undefined {
  const parts = param.split("_");
  if (parts.length !== count) return undefined;
  const nums = parts.map(Number);
  return nums.every((n) => Number.isFinite(n)) ? nums : undefined;
}

/** Round to a number of significant figures: 149,745 → 150,000. */
export function roundSig(v: number, sig = 2): number {
  if (v === 0) return 0;
  const p = 10 ** (Math.floor(Math.log10(Math.abs(v))) - sig + 1);
  return Math.round(v / p) * p;
}

/** "About $150,000", "About 2.1 times". */
export function about(v: number, unit: Unit, sig = 2): string {
  return `About ${formatValue(roundSig(v, sig), unit)}`;
}

const SUPERSCRIPT = "⁰¹²³⁴⁵⁶⁷⁸⁹";
/** 40 → "⁴⁰", for writing powers like 1.07⁴⁰. */
export function sup(n: number): string {
  return String(n)
    .split("")
    .map((d) => SUPERSCRIPT[Number(d)] ?? d)
    .join("");
}

/** Plain number with thousands separators and at most `digits` decimals: 1.5, 2,048. */
export function num(v: number, digits = 1): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(v);
}

/** The share of a bell curve below z standard deviations from the average. */
export function normalCdf(z: number): number {
  // Abramowitz and Stegun's approximation of the error function (accurate to about 1 in 10 million).
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const erf = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

/**
 * A percentage for display: whole numbers between 10% and 90%, one decimal nearer 0% or 100%, so 99.6% doesn't
 * become "100%" (or 0.4% become "0%").
 */
export function roundPercent(p: number): number {
  return p >= 10 && p <= 90 ? Math.round(p) : Math.round(p * 10) / 10;
}
