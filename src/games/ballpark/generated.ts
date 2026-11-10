// Questions generated fresh for each game, so they never repeat exactly:
// - "Name a country whose population is closest to X million"
// - "Who was the Xth president of the United States?"
// Players answer these by picking from a list (see pickers.ts).
// Shared by practice mode and the room server: keep it free of browser-only code.
import { COUNTRIES, POPULATION_SOURCE } from "./countries";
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

const TEMPLATES: Template[] = [
  {
    prefix: "country-pop:",
    share: 1 / 5,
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
];

/** The question ids for one game: mostly fixed questions, plus some generated ones. */
export function pickQuestionIds(count: number, rand: () => number = Math.random): string[] {
  const shuffle = <T>(xs: T[]) => {
    for (let i = xs.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [xs[i], xs[j]] = [xs[j], xs[i]];
    }
    return xs;
  };
  const generated: string[] = [];
  for (const t of TEMPLATES) {
    const want = Math.round(count * t.share);
    const targets = new Set<number>();
    for (let tries = 0; targets.size < want && tries < 100; tries++) targets.add(t.randomTarget(rand));
    for (const x of targets) generated.push(`${t.prefix}${x}`);
  }
  const fixed = shuffle(QUESTIONS.map((q) => q.id)).slice(0, Math.max(0, count - generated.length));
  return shuffle([...fixed, ...generated]).slice(0, count);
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
