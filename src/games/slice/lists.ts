// The lists players pick their answers from: countries, languages, US states, Olympic teams. A list holds every
// reasonable answer, not just the right ones, so the suggestions don't give anything away.
// Shared by the browser and the room server: keep it free of browser-only code.
import { COUNTRIES } from "../ballpark/countries";
import type { PickOption } from "../ballpark/pickers";

export type ListKind = "country" | "language" | "state" | "olympic";

export interface PickListInfo {
  label: string;
  placeholder: string;
  noMatch: string;
  options: PickOption[];
  alphabetical: boolean;
}

const countries: PickOption[] = COUNTRIES.map((c) => ({ id: c.code, name: c.name, aliases: c.aliases }));

/** Major languages, by the names people use for them. Varieties are grouped (Arabic, Chinese → Mandarin). */
const LANGUAGE_NAMES: [string, string[]?][] = [
  ["English"],
  ["Mandarin Chinese", ["Mandarin", "Chinese", "Putonghua", "Standard Chinese"]],
  ["Hindi"],
  ["Spanish", ["Castilian", "Espanol"]],
  ["Arabic", ["Modern Standard Arabic", "Standard Arabic"]],
  ["French"],
  ["Bengali", ["Bangla"]],
  ["Portuguese"],
  ["Russian"],
  ["Indonesian", ["Bahasa Indonesia", "Bahasa"]],
  ["Urdu"],
  ["German"],
  ["Japanese"],
  ["Nigerian Pidgin", ["Pidgin", "Naija"]],
  ["Marathi"],
  ["Telugu"],
  ["Turkish"],
  ["Tamil"],
  ["Cantonese", ["Yue Chinese", "Yue"]],
  ["Vietnamese"],
  ["Wu Chinese", ["Wu", "Shanghainese"]],
  ["Tagalog", ["Filipino"]],
  ["Korean"],
  ["Persian", ["Farsi", "Dari"]],
  ["Hausa"],
  ["Swahili", ["Kiswahili"]],
  ["Javanese"],
  ["Italian"],
  ["Punjabi", ["Panjabi"]],
  ["Gujarati"],
  ["Thai"],
  ["Kannada"],
  ["Amharic"],
  ["Bhojpuri"],
  ["Polish"],
  ["Ukrainian"],
  ["Malay", ["Bahasa Melayu"]],
  ["Dutch", ["Flemish"]],
  ["Yoruba"],
  ["Igbo"],
  ["Malayalam"],
  ["Odia", ["Oriya"]],
  ["Burmese", ["Myanmar"]],
  ["Romanian"],
  ["Greek"],
  ["Hebrew"],
  ["Czech"],
  ["Hungarian"],
  ["Swedish"],
  ["Zulu", ["isiZulu"]],
  ["Somali"],
  ["Pashto"],
  ["Kurdish"],
  ["Nepali"],
  ["Sinhala", ["Sinhalese"]],
  ["Khmer", ["Cambodian"]],
  ["Uzbek"],
  ["Azerbaijani", ["Azeri"]],
  ["Serbian"],
  ["Croatian"],
  ["Finnish"],
  ["Danish"],
  ["Norwegian"],
  ["Latin"],
  ["Esperanto"],
];

const languages: PickOption[] = LANGUAGE_NAMES.map(([name, aliases = []]) => ({
  id: name.toLowerCase().replace(/[^a-z]+/g, "-"),
  name,
  aliases,
}));

/** The 50 states and DC, with postal abbreviations. */
const STATES: [string, string][] = [
  ["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"], ["CA", "California"],
  ["CO", "Colorado"], ["CT", "Connecticut"], ["DE", "Delaware"], ["FL", "Florida"], ["GA", "Georgia"],
  ["HI", "Hawaii"], ["ID", "Idaho"], ["IL", "Illinois"], ["IN", "Indiana"], ["IA", "Iowa"],
  ["KS", "Kansas"], ["KY", "Kentucky"], ["LA", "Louisiana"], ["ME", "Maine"], ["MD", "Maryland"],
  ["MA", "Massachusetts"], ["MI", "Michigan"], ["MN", "Minnesota"], ["MS", "Mississippi"], ["MO", "Missouri"],
  ["MT", "Montana"], ["NE", "Nebraska"], ["NV", "Nevada"], ["NH", "New Hampshire"], ["NJ", "New Jersey"],
  ["NM", "New Mexico"], ["NY", "New York"], ["NC", "North Carolina"], ["ND", "North Dakota"], ["OH", "Ohio"],
  ["OK", "Oklahoma"], ["OR", "Oregon"], ["PA", "Pennsylvania"], ["RI", "Rhode Island"], ["SC", "South Carolina"],
  ["SD", "South Dakota"], ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"], ["VT", "Vermont"],
  ["VA", "Virginia"], ["WA", "Washington"], ["WV", "West Virginia"], ["WI", "Wisconsin"], ["WY", "Wyoming"],
  ["DC", "District of Columbia"],
];

const states: PickOption[] = STATES.map(([abbr, name]) => ({
  id: abbr,
  name,
  aliases: name === "District of Columbia" ? [abbr, "Washington DC", "Washington D.C."] : [abbr],
}));

/** Every country, plus Olympic teams that no longer exist. Russia is not the Soviet Union. */
const olympic: PickOption[] = [
  ...countries,
  { id: "URS", name: "Soviet Union", aliases: ["USSR", "U.S.S.R.", "Union of Soviet Socialist Republics", "CCCP"] },
  { id: "GDR", name: "East Germany", aliases: ["German Democratic Republic", "GDR", "DDR"] },
  { id: "FRG", name: "West Germany", aliases: ["FRG"] },
  { id: "EUN", name: "Unified Team", aliases: ["EUN"] },
  { id: "TCH", name: "Czechoslovakia", aliases: [] },
  { id: "YUG", name: "Yugoslavia", aliases: [] },
];

export const LISTS: Record<ListKind, PickListInfo> = {
  country: {
    label: "Your country",
    placeholder: "Start typing a country",
    noMatch: "Pick a country from the list.",
    options: countries,
    alphabetical: true,
  },
  language: {
    label: "Your language",
    placeholder: "Start typing a language",
    noMatch: "Pick a language from the list.",
    options: languages,
    alphabetical: false,
  },
  state: {
    label: "Your state",
    placeholder: "Start typing a state",
    noMatch: "Pick a state from the list.",
    options: states,
    alphabetical: true,
  },
  olympic: {
    label: "Your team",
    placeholder: "Start typing a country",
    noMatch: "Pick a country or team from the list.",
    options: olympic,
    alphabetical: true,
  },
};

export function optionName(kind: ListKind, id: string): string | undefined {
  return LISTS[kind].options.find((o) => o.id === id)?.name;
}
