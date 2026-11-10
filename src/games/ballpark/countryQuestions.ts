// "Name a country whose population is closest to X million" questions. X is picked fresh each time, so
// these never repeat exactly. Shared by practice mode and the room server: keep it free of browser-only code.
import { COUNTRIES, POPULATION_SOURCE, type Country } from "./countries";
import { BY_ID, QUESTIONS, type Question } from "./questions";
import { formatValue } from "./scoring";

const PREFIX = "country-pop:";
/** Targets stay in this range: above it, only a few giant countries are anywhere near. */
const MIN_POP = 2e6;
const MAX_POP = 150e6;
/** About 1 in 5 questions in a game is a country question. */
const SHARE = 1 / 5;

export const COUNTRY_BY_CODE: ReadonlyMap<string, Country> = new Map(COUNTRIES.map((c) => [c.code, c]));

/**
 * Pick a target by choosing a real country and rounding its population to a nice number, so there's
 * always at least one good answer. Returns the target in millions.
 */
function randomTarget(rand: () => number): number {
  const pool = COUNTRIES.filter((c) => c.population >= MIN_POP && c.population <= MAX_POP);
  const pop = pool[Math.floor(rand() * pool.length)].population / 1e6;
  const step = pop < 10 ? 1 : pop < 100 ? 5 : 10;
  return Math.max(1, Math.round(pop / step) * step);
}

/** The question ids for one game: mostly fixed questions, plus about 1 in 5 country questions. */
export function pickQuestionIds(count: number, rand: () => number = Math.random): string[] {
  const shuffle = <T>(xs: T[]) => {
    for (let i = xs.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [xs[i], xs[j]] = [xs[j], xs[i]];
    }
    return xs;
  };
  const countryCount = Math.round(count * SHARE);
  const targets = new Set<number>();
  for (let tries = 0; targets.size < countryCount && tries < 100; tries++) targets.add(randomTarget(rand));
  const fixed = shuffle(QUESTIONS.map((q) => q.id)).slice(0, count - targets.size);
  return shuffle([...fixed, ...[...targets].map((t) => `${PREFIX}${t}`)]);
}

/** Look up any question id, fixed or generated. */
export function resolveQuestion(id: string): Question | undefined {
  const fixed = BY_ID.get(id);
  if (fixed) return fixed;
  if (!id.startsWith(PREFIX)) return undefined;
  const millions = Number(id.slice(PREFIX.length));
  if (!Number.isFinite(millions) || millions <= 0) return undefined;
  const target = millions * 1e6;

  const people = (c: Country) => `${c.name} (${formatPopulation(c.population)})`;
  const best = [...COUNTRIES].sort((a, b) => Math.abs(Math.log(a.population / target)) - Math.abs(Math.log(b.population / target)));
  return {
    id,
    kind: "Everyday stats",
    prompt: `Name a country whose population is closest to ${formatValue(target, "count")}.`,
    unit: "count",
    countLabel: "people",
    pick: "country",
    answer: target,
    answerText: people(best[0]),
    explanation: `Also close: ${best.slice(1, 4).map(people).join(", ")}. You score by how close your country's population is to ${formatValue(target, "count")}, the same way as a typed guess.`,
    source: POPULATION_SOURCE,
  };
}

/** A population to 3 significant figures: "10.6 million", "933,000". */
export function formatPopulation(n: number): string {
  const digits = Math.floor(Math.log10(n)) + 1;
  const unit = 10 ** Math.max(0, digits - 3);
  return formatValue(Math.round(n / unit) * unit, "count");
}

/** Lowercase, no accents or punctuation: "Côte d'Ivoire" → "cote d ivoire". */
function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const SEARCH = COUNTRIES.map((c) => ({ country: c, name: normalize(c.name), aliases: c.aliases.map(normalize) }));

/** The country exactly matching what was typed (its name or another of its names), if any. */
export function findCountry(text: string): Country | undefined {
  const t = normalize(text).replace(/^the /, "");
  if (!t) return undefined;
  return SEARCH.find((s) => s.name === t || s.aliases.includes(t))?.country;
}

/** Countries to suggest as someone types, best matches first. */
export function suggestCountries(text: string, limit = 6): Country[] {
  const t = normalize(text);
  if (!t) return [];
  const rank = (s: (typeof SEARCH)[number]) => {
    if (s.name.startsWith(t)) return 0;
    if (s.name.split(" ").some((w) => w.startsWith(t))) return 1;
    if (s.aliases.some((a) => a.startsWith(t))) return 2;
    if (t.length >= 3 && s.aliases.some((a) => a.split(" ").some((w) => w.startsWith(t)))) return 3;
    return -1;
  };
  return SEARCH.map((s) => ({ s, r: rank(s) }))
    .filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r || a.s.name.localeCompare(b.s.name))
    .slice(0, limit)
    .map((x) => x.s.country);
}
