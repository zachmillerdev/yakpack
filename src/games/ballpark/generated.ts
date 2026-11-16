// Questions generated fresh for each game, so they never repeat exactly:
// - Picking from a list: "Name a country whose population is closest to X million", "Who was the Xth
//   president?", "What language has closest to X million native speakers?" (see pickers.ts)
// - "What is the top speed of a cheetah?", for one of 100 animals (animals.ts)
// - "In what year did … come out?", for one of 100 movies and songs (releases.ts)
// - Formula questions with random numbers: bell curves and the scale of the solar system (formulas.ts)
// Shared by the browser and the room server: keep it free of browser-only code.
import { ANIMALS } from "./animals";
import { COUNTRIES, POPULATION_SOURCE } from "./countries";
import { FORMULA_TEMPLATES } from "./formulas";
import { LANGUAGES, LANGUAGES_SOURCE } from "./languages";
import { LATEST_PRESIDENT, PRESIDENTS, PRESIDENTS_SOURCE, ordinal } from "./presidents";
import { PICKERS } from "./pickers";
import { BY_ID, QUESTIONS, type Question } from "./questions";
import { RELEASES } from "./releases";
import { formatValue } from "./scoring";
import { choose, type Template } from "./template";

/** Country targets stay in this range: above it, only a few giant countries are anywhere near. */
const MIN_POP = 2e6;
const MAX_POP = 150e6;

/** Choose a real number from the list and round it to a nice one, so there's always a good answer. */
function niceTarget(values: number[], rand: () => number): number {
  const v = choose(rand, values);
  const step = v < 10 ? 1 : v < 100 ? 5 : 10;
  return Math.max(1, Math.round(v / step) * step);
}

/** A whole number above 0, or undefined. */
function positiveInt(param: string): number | undefined {
  const n = Number(param);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

const article = (name: string) => (/^[aeiou]/i.test(name) ? "an" : "a");

const COUNTRY: Template = {
  prefix: "country-pop:",
  share: 1 / 80,
  // In millions.
  random: (rand) =>
    String(
      niceTarget(
        COUNTRIES.filter((c) => c.population >= MIN_POP && c.population <= MAX_POP).map((c) => c.population / 1e6),
        rand,
      ),
    ),
  build: (param, id) => {
    const millions = positiveInt(param);
    if (!millions) return undefined;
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
      explanation: `Also close: ${best
        .slice(1, 4)
        .map((c) => show(c.code))
        .join(", ")}.`,
      source: POPULATION_SOURCE,
    };
  },
};

const PRESIDENT: Template = {
  prefix: "president:",
  share: 1 / 80,
  random: (rand) => String(1 + Math.floor(rand() * LATEST_PRESIDENT)),
  build: (param, id) => {
    const n = positiveInt(param);
    if (!n || n > LATEST_PRESIDENT) return undefined;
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
};

const LANGUAGE: Template = {
  prefix: "language:",
  share: 1 / 80,
  // In millions. Above about 150 million there are only a few giant languages, so leave those out.
  random: (rand) =>
    String(
      niceTarget(
        LANGUAGES.map((l) => l.millions).filter((m) => m <= 150),
        rand,
      ),
    ),
  build: (param, id) => {
    const millions = positiveInt(param);
    if (!millions) return undefined;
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
      explanation: `Also close: ${best
        .slice(1, 4)
        .map((l) => show(l.id))
        .join(", ")}.`,
      source: LANGUAGES_SOURCE,
    };
  },
};

const ANIMAL: Template = {
  // The number is the animal's place in animals.ts, starting at 1.
  prefix: "animal:",
  share: 1 / 80,
  random: (rand) => String(1 + Math.floor(rand() * ANIMALS.length)),
  build: (param, id) => {
    const n = positiveInt(param);
    const a = n ? ANIMALS[n - 1] : undefined;
    if (!a) return undefined;
    const the = `${article(a.name)} ${a.name}`;
    const prompt = {
      run: `What is the top speed of ${the}, in miles per hour?`,
      fly: `How fast can ${the} fly, in miles per hour?`,
      swim: `How fast can ${the} swim, in miles per hour?`,
      dive: `How fast can ${the} dive, in miles per hour?`,
    }[a.motion];
    const compare = a.name === "human" ? "" : "For comparison, the fastest human sprint ever, by Usain Bolt, peaked at about 28 mph.";
    return {
      id,
      kind: "Everyday stats",
      prompt,
      unit: "mph",
      answer: a.mph,
      answerText: `About ${formatValue(a.mph, "mph")}`,
      explanation: [a.note, compare].filter(Boolean).join(" "),
      source: a.source,
    };
  },
};

const RELEASE: Template = {
  // The number is the title's place in releases.ts, starting at 1.
  prefix: "release:",
  share: 1 / 40,
  random: (rand) => String(1 + Math.floor(rand() * RELEASES.length)),
  build: (param, id) => {
    const n = positiveInt(param);
    const r = n ? RELEASES[n - 1] : undefined;
    if (!r) return undefined;
    const search = encodeURIComponent(`${r.title} ${r.kind === "movie" ? "film" : "song"} ${r.by}`);
    return {
      id,
      kind: "History",
      prompt:
        r.kind === "movie" ? `In what year did the movie "${r.title}" come out?` : `In what year did "${r.title}" by ${r.by} come out?`,
      unit: "year",
      answer: r.year,
      answerText: String(r.year),
      explanation: r.kind === "movie" ? `"${r.title}" was directed by ${r.by}.` : `"${r.title}" is by ${r.by}.`,
      source: { label: "Wikipedia", url: `https://en.wikipedia.org/wiki/Special:Search?search=${search}` },
    };
  },
};

/** Formula questions each come up about as often as any one fixed question. */
const FORMULA_SHARE = 1 / (QUESTIONS.length + FORMULA_TEMPLATES.length);

/** Every kind of generated question. Exported for the tests. */
export const TEMPLATES: Template[] = [
  COUNTRY,
  PRESIDENT,
  LANGUAGE,
  ANIMAL,
  RELEASE,
  ...FORMULA_TEMPLATES.map((t) => ({ ...t, share: FORMULA_SHARE })),
];

/**
 * The question ids for one game. Each question independently has a `share` chance of being each generated
 * kind (1 in 40 for release years, 1 in 80 each for presidents, countries, languages and animals, and each formula
 * question as often as any one fixed question) and is otherwise a fixed question. Nothing is guaranteed:
 * a game can have none of a kind, or several.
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
    // Don't repeat a question within one game.
    if (t) for (let tries = 0; tries < 20 && (!id || ids.includes(id)); tries++) id = `${t.prefix}${t.random(rand)}`;
    ids.push(id && !ids.includes(id) ? id : fixed.pop()!);
  }
  return ids;
}

/** Look up any question id, fixed or generated. */
export function resolveQuestion(id: string): Question | undefined {
  const fixed = BY_ID.get(id);
  if (fixed) return fixed;
  const t = TEMPLATES.find((t) => id.startsWith(t.prefix));
  return t?.build(id.slice(t.prefix.length), id);
}
