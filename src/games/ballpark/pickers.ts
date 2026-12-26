// Questions answered by picking something from a list (a country, a president) instead of typing a number.
// Each kind of pick turns the chosen item into a number, which is scored like a typed guess.
// Shared by the browser and the room server: keep it free of browser-only code.
import { COUNTRIES } from "../../lib/data/countries";
import { LANGUAGES } from "./languages";
import { ordinal } from "../../lib/ordinal";
import { findIn, suggestIn, type PickList } from "../../lib/pick";
import { PRESIDENTS } from "../../lib/data/presidents";
import { formatValue } from "./scoring";

export type PickKind = "country" | "president" | "language";

interface Picker extends PickList {
  /** The number a pick is scored as, given the question's answer. */
  value: (id: string, answer: number) => number | undefined;
  /** How a pick is shown after the reveal, like "Sweden (10.6 million)". */
  describe: (id: string) => string;
}

const countryById = new Map(COUNTRIES.map((c) => [c.code, c]));
const presidentById = new Map(PRESIDENTS.map((p) => [p.id, p]));
const languageById = new Map(LANGUAGES.map((l) => [l.id, l]));

/** A population to 3 significant figures: "10.6 million", "933,000". */
export function formatPopulation(n: number): string {
  const digits = Math.floor(Math.log10(n)) + 1;
  const unit = 10 ** Math.max(0, digits - 3);
  return formatValue(Math.round(n / unit) * unit, "count");
}

export const PICKERS: Record<PickKind, Picker> = {
  country: {
    label: "Your country",
    placeholder: "Start typing a country",
    noMatch: "Pick a country from the list.",
    options: COUNTRIES.map((c) => ({ id: c.code, name: c.name, aliases: c.aliases })),
    alphabetical: true,
    value: (id) => countryById.get(id)?.population,
    describe: (id) => {
      const c = countryById.get(id);
      return c ? `${c.name} (${formatPopulation(c.population)})` : id;
    },
  },
  president: {
    label: "Your president",
    placeholder: "Start typing a name",
    noMatch: "Pick a president from the list.",
    options: PRESIDENTS,
    // Cleveland and Trump count as whichever of their two numbers is closer.
    value: (id, answer) => {
      const p = presidentById.get(id);
      return p ? p.numbers.reduce((best, n) => (Math.abs(n - answer) < Math.abs(best - answer) ? n : best)) : undefined;
    },
    describe: (id) => {
      const p = presidentById.get(id);
      return p ? `${p.name} (${p.numbers.map(ordinal).join(" and ")})` : id;
    },
  },
  language: {
    label: "Your language",
    placeholder: "Start typing a language",
    noMatch: "Pick a language from the list.",
    options: LANGUAGES,
    value: (id) => {
      const l = languageById.get(id);
      return l && l.millions * 1e6;
    },
    describe: (id) => {
      const l = languageById.get(id);
      return l ? `${l.name} (${formatValue(l.millions * 1e6, "count")})` : id;
    },
  },
};

export function optionName(kind: PickKind, id: string): string | undefined {
  return PICKERS[kind].options.find((o) => o.id === id)?.name;
}

export const findOption = (kind: PickKind, text: string) => findIn(PICKERS[kind].options, text);
export const suggestOptions = (kind: PickKind, text: string, limit = 6) =>
  suggestIn(PICKERS[kind].options, text, limit, PICKERS[kind].alphabetical);
