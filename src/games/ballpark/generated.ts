// Questions generated fresh for each game, so they never repeat exactly:
// - "Name a country whose population is closest to X million"
// - "Who was the Xth president of the United States?"
// - "What language has closest to X million native speakers?"
// Players answer these by picking from a list (see pickers.ts).
// Shared by practice mode and the room server: keep it free of browser-only code.
import { COUNTRIES, POPULATION_SOURCE } from "./countries";
import { LANGUAGES, LANGUAGES_SOURCE } from "./languages";
import { LATEST_PRESIDENT, PRESIDENTS, PRESIDENTS_SOURCE, ordinal } from "./presidents";
import { PICKERS } from "./pickers";
import { BY_ID, QUESTIONS, type Question } from "./questions";
import { formatValue } from "./scoring";

interface Template {
  prefix: string;
  /** Share of each game's questions that use this template. */
  share: number;
  randomTarget: (rand: () => number) => number;
  build: (target: number, id: string) => Question;
}

/** Country targets stay in this range: above it, only a few giant countries are anywhere near. */
const MIN_POP = 2e6;
const MAX_POP = 150e6;

/** Choose a real number from the list and round it to a nice one, so there's always a good answer. */
function niceTarget(values: number[], rand: () => number): number {
  const v = values[Math.floor(rand() * values.length)];
  const step = v < 10 ? 1 : v < 100 ? 5 : 10;
  return Math.max(1, Math.round(v / step) * step);
}

const TEMPLATES: Template[] = [
  {
    prefix: "country-pop:",
    share: 1 / 10,
    // Choose a real country and round its population to a nice number, so there's always a good answer.
    // The target is in millions.
    randomTarget: (rand) => {
      const pool = COUNTRIES.filter((c) => c.population >= MIN_POP && c.population <= MAX_POP);
      const pop = pool[Math.floor(rand() * pool.length)].population / 1e6;
      const step = pop < 10 ? 1 : pop < 100 ? 5 : 10;
      return Math.max(1, Math.round(pop / step) * step);
    },
    build: (millions, id) => {
      const target = millions * 1e6;
      const best = [...COUNTRIES].sort((a, b) => Math.abs(Math.log(a.population / target)) - Math.abs(Math.log(b.population / target)));
      const show = (code: string) => PICKERS.country.describe(code);
      return {
        id,
        kind: "Everyday stats",
        prompt: `Name a country whose population is closest to ${formatValue(target, "count")}.`,
        unit: "count",
        countLabel: "people",
        pick: "country",
        answer: target,
        answerText: show(best[0].code),
        explanation: `Also close: ${best.slice(1, 4).map((c) => show(c.code)).join(", ")}.`,
        source: POPULATION_SOURCE,
      };
    },
  },
  {
    prefix: "president:",
    share: 1 / 10,
    randomTarget: (rand) => 1 + Math.floor(rand() * LATEST_PRESIDENT),
    build: (n, id) => {
      const at = (k: number) => PRESIDENTS.find((p) => p.numbers.includes(k));
      const before = at(n - 1);
      const after = at(n + 1);
      const around = [before && `${before.name} was ${ordinal(n - 1)}`, after && `${after.name} was ${ordinal(n + 1)}`].filter(Boolean);
      return {
        id,
        kind: "History",
        prompt: `Who ${n === LATEST_PRESIDENT ? "is" : "was"} the ${ordinal(n)} president of the United States?`,
        unit: "ordinal",
        pick: "president",
        answer: n,
        answerText: at(n)?.name ?? "",
        explanation: around.length ? `${around.join(", and ")}.` : "",
        source: PRESIDENTS_SOURCE,
      };
    },
  },
  {
    prefix: "language:",
    share: 1 / 20,
    // In millions. Above about 150 million there are only a few giant languages, so leave those out.
    randomTarget: (rand) => niceTarget(LANGUAGES.map((l) => l.millions).filter((m) => m <= 150), rand),
    build: (millions, id) => {
      const target = millions * 1e6;
      const best = [...LANGUAGES].sort((a, b) => Math.abs(Math.log(a.millions / millions)) - Math.abs(Math.log(b.millions / millions)));
      const show = (lid: string) => PICKERS.language.describe(lid);
      return {
        id,
        kind: "Everyday stats",
        prompt: `What language has closest to ${formatValue(target, "count")} native speakers?`,
        unit: "count",
        countLabel: "speakers",
        pick: "language",
        answer: target,
        answerText: show(best[0].id),
        explanation: `Also close: ${best.slice(1, 4).map((l) => show(l.id)).join(", ")}.`,
        source: LANGUAGES_SOURCE,
      };
    },
  },
];

/**
 * The question ids for one game. Each question independently has a `share` chance of being each generated
 * kind (1 in 10 for countries, 1 in 10 for presidents, 1 in 20 for languages) and is otherwise a fixed question. Nothing is
 * guaranteed: a game can have none of a kind, or several.
 */
export function pickQuestionIds(count: number, rand: () => number = Math.random): string[] {
  const fixed = QUESTIONS.map((q) => q.id);
  for (let i = fixed.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [fixed[i], fixed[j]] = [fixed[j], fixed[i]];
  }
  const ids: string[] = [];
  for (let slot = 0; slot < count; slot++) {
    let roll = rand();
    const t = TEMPLATES.find((t) => (roll -= t.share) < 0);
    let id: string | undefined;
    // Don't repeat a target within one game.
    for (let tries = 0; t && tries < 20 && (!id || ids.includes(id)); tries++) id = `${t.prefix}${t.randomTarget(rand)}`;
    ids.push(id && !ids.includes(id) ? id : fixed.pop()!);
  }
  return ids;
}

/** Look up any question id, fixed or generated. */
export function resolveQuestion(id: string): Question | undefined {
  const fixed = BY_ID.get(id);
  if (fixed) return fixed;
  const t = TEMPLATES.find((t) => id.startsWith(t.prefix));
  if (!t) return undefined;
  const target = Number(id.slice(t.prefix.length));
  if (!Number.isFinite(target) || target <= 0) return undefined;
  return t.build(target, id);
}
