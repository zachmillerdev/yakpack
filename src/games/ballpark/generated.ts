// Questions generated fresh for each game, so they never repeat exactly:
// - Picking from a list: "Name a country whose population is closest to X million", "Who was the Xth
//   president?" (see pickers.ts)
// - "How many native speakers does Italian have?", for one of the well-known languages (languages.ts)
// - "What is the top speed of a cheetah?", for one of 100 animals (animals.ts)
// - "In what year did … come out?", for one of 100 movies and songs (releases.ts)
// - Formula questions with random numbers: bell curves and the scale of the solar system (formulas.ts)
// Shared by the browser and the room server: keep it free of browser-only code.
import { ANIMALS } from "./animals";
import { COUNTRIES, POPULATION_SOURCE } from "../../lib/data/countries";
import { FORMULA_TEMPLATES } from "./formulas";
import { ASKED_LANGUAGES, LANGUAGES, LANGUAGES_SOURCE } from "./languages";
import { LATEST_PRESIDENT, PRESIDENTS, PRESIDENTS_SOURCE } from "../../lib/data/presidents";
import { ordinal } from "../../lib/ordinal";
import { PICKERS } from "./pickers";
import { BY_ID, QUESTIONS, type Question } from "./questions";
import { RELEASES } from "./releases";
import { formatValue } from "./scoring";
import { choose, type Template } from "./template";

type BaseTemplate = Omit<Template, "share">;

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

const COUNTRY: BaseTemplate = {
  prefix: "country-pop:",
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

const PRESIDENT: BaseTemplate = {
  prefix: "president:",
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

const SPEAKERS: BaseTemplate = {
  prefix: "speakers:",
  random: (rand) => choose(rand, ASKED_LANGUAGES).id,
  build: (param, id) => {
    const l = ASKED_LANGUAGES.find((l) => l.id === param);
    if (!l) return undefined;
    const show = (millions: number) => formatValue(millions * 1e6, "count");
    const closest = ASKED_LANGUAGES.filter((o) => o !== l)
      .sort((a, b) => Math.abs(Math.log(a.millions / l.millions)) - Math.abs(Math.log(b.millions / l.millions)))
      .slice(0, 2)
      .map((o) => `${o.name} (${show(o.millions)})`);
    return {
      id,
      kind: "Everyday stats",
      prompt: `How many native speakers does ${l.name} have?`,
      unit: "count",
      countLabel: "speakers",
      answer: l.millions * 1e6,
      answerText: `About ${show(l.millions)}`,
      explanation: `That's people who grew up speaking it, as counted in 2019. Closest in size: ${closest.join(" and ")}.`,
      source: LANGUAGES_SOURCE,
    };
  },
};

/** No longer asked (SPEAKERS replaced it), but still found by its id, for games already played and Dailies already picked. */
const LANGUAGE: BaseTemplate = {
  prefix: "language:",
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

const ANIMAL: BaseTemplate = {
  // The number is the animal's place in animals.ts, starting at 1.
  prefix: "animal:",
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

const RELEASE: BaseTemplate = {
  // The number is the title's place in releases.ts, starting at 1.
  prefix: "release:",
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

const BASE_TEMPLATES: BaseTemplate[] = [COUNTRY, PRESIDENT, SPEAKERS, ANIMAL, RELEASE, ...FORMULA_TEMPLATES];

/** Each kind of generated question comes up as often as any one fixed question. */
const SHARE = 1 / (QUESTIONS.length + BASE_TEMPLATES.length);

/** Kinds that are never picked any more. */
const RETIRED_TEMPLATES: BaseTemplate[] = [LANGUAGE];

/** Every kind of generated question still picked. Exported for the tests and the daily. */
export const TEMPLATES: Template[] = BASE_TEMPLATES.map((t) => ({ ...t, share: SHARE }));

/**
 * The question ids for one game. Each question independently has a `share` chance of being each generated
 * kind (each kind as often as any one fixed question) and is otherwise a fixed question. Nothing is guaranteed:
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
  const t = [...TEMPLATES, ...RETIRED_TEMPLATES].find((t) => id.startsWith(t.prefix));
  return t?.build(id.slice(t.prefix.length), id);
}
