// The lists players pick their answers from: countries, languages, US states, Olympic teams. A list holds every
// reasonable answer, not just the right ones, so the suggestions don't give anything away.
// Shared by the browser and the room server: keep it free of browser-only code.
import { COUNTRIES } from "../ballpark/countries";
import type { PickOption } from "../ballpark/pickers";
import { PRESIDENTS } from "../ballpark/presidents";

export type ListKind = "country" | "language" | "state" | "olympic" | "worldcup" | "element" | "moon" | "president";

export interface PickListInfo {
  label: string;
  placeholder: string;
  noMatch: string;
  options: PickOption[];
  alphabetical: boolean;
}

/** Every country, plus Vatican City (which isn't a UN member, so it's not in Ballpark's population data). */
const countries: PickOption[] = [
  ...COUNTRIES.map((c) => ({ id: c.code, name: c.name, aliases: c.aliases })),
  { id: "VAT", name: "Vatican City", aliases: ["Vatican", "Holy See", "Vatican City State"] },
].sort((a, b) => a.name.localeCompare(b.name));

/** Football teams: countries, with West Germany counted as Germany (FIFA treats them as the same team). */
const football: PickOption[] = countries.map((c) =>
  c.id === "DEU" ? { ...c, aliases: [...c.aliases, "West Germany", "FRG"] } : c,
);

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

/** All 118 elements, by name, with their symbols (and the American and British spellings). */
const ELEMENTS: [string, string, string[]?][] = [
  ["H", "Hydrogen"], ["He", "Helium"], ["Li", "Lithium"], ["Be", "Beryllium"], ["B", "Boron"], ["C", "Carbon"],
  ["N", "Nitrogen"], ["O", "Oxygen"], ["F", "Fluorine"], ["Ne", "Neon"], ["Na", "Sodium"], ["Mg", "Magnesium"],
  ["Al", "Aluminum", ["Aluminium"]], ["Si", "Silicon"], ["P", "Phosphorus"], ["S", "Sulfur", ["Sulphur"]], ["Cl", "Chlorine"],
  ["Ar", "Argon"], ["K", "Potassium"], ["Ca", "Calcium"], ["Sc", "Scandium"], ["Ti", "Titanium"], ["V", "Vanadium"],
  ["Cr", "Chromium"], ["Mn", "Manganese"], ["Fe", "Iron"], ["Co", "Cobalt"], ["Ni", "Nickel"], ["Cu", "Copper"],
  ["Zn", "Zinc"], ["Ga", "Gallium"], ["Ge", "Germanium"], ["As", "Arsenic"], ["Se", "Selenium"], ["Br", "Bromine"],
  ["Kr", "Krypton"], ["Rb", "Rubidium"], ["Sr", "Strontium"], ["Y", "Yttrium"], ["Zr", "Zirconium"], ["Nb", "Niobium"],
  ["Mo", "Molybdenum"], ["Tc", "Technetium"], ["Ru", "Ruthenium"], ["Rh", "Rhodium"], ["Pd", "Palladium"], ["Ag", "Silver"],
  ["Cd", "Cadmium"], ["In", "Indium"], ["Sn", "Tin"], ["Sb", "Antimony"], ["Te", "Tellurium"], ["I", "Iodine"],
  ["Xe", "Xenon"], ["Cs", "Cesium", ["Caesium"]], ["Ba", "Barium"], ["La", "Lanthanum"], ["Ce", "Cerium"], ["Pr", "Praseodymium"],
  ["Nd", "Neodymium"], ["Pm", "Promethium"], ["Sm", "Samarium"], ["Eu", "Europium"], ["Gd", "Gadolinium"], ["Tb", "Terbium"],
  ["Dy", "Dysprosium"], ["Ho", "Holmium"], ["Er", "Erbium"], ["Tm", "Thulium"], ["Yb", "Ytterbium"], ["Lu", "Lutetium"],
  ["Hf", "Hafnium"], ["Ta", "Tantalum"], ["W", "Tungsten", ["Wolfram"]], ["Re", "Rhenium"], ["Os", "Osmium"], ["Ir", "Iridium"],
  ["Pt", "Platinum"], ["Au", "Gold"], ["Hg", "Mercury"], ["Tl", "Thallium"], ["Pb", "Lead"], ["Bi", "Bismuth"],
  ["Po", "Polonium"], ["At", "Astatine"], ["Rn", "Radon"], ["Fr", "Francium"], ["Ra", "Radium"], ["Ac", "Actinium"],
  ["Th", "Thorium"], ["Pa", "Protactinium"], ["U", "Uranium"], ["Np", "Neptunium"], ["Pu", "Plutonium"], ["Am", "Americium"],
  ["Cm", "Curium"], ["Bk", "Berkelium"], ["Cf", "Californium"], ["Es", "Einsteinium"], ["Fm", "Fermium"], ["Md", "Mendelevium"],
  ["No", "Nobelium"], ["Lr", "Lawrencium"], ["Rf", "Rutherfordium"], ["Db", "Dubnium"], ["Sg", "Seaborgium"], ["Bh", "Bohrium"],
  ["Hs", "Hassium"], ["Mt", "Meitnerium"], ["Ds", "Darmstadtium"], ["Rg", "Roentgenium"], ["Cn", "Copernicium"], ["Nh", "Nihonium"],
  ["Fl", "Flerovium"], ["Mc", "Moscovium"], ["Lv", "Livermorium"], ["Ts", "Tennessine"], ["Og", "Oganesson"],
];

const elements: PickOption[] = ELEMENTS.map(([symbol, name, aliases = []]) => ({ id: symbol, name, aliases: [symbol, ...aliases] }));

/** The Solar System's well-known moons (every moon over about 200 km across, and some famous small ones), plus
 * Pluto and the other big dwarf planets, which people often mistake for moons. */
const MOONS: [string, string?][] = [
  ["Moon", "Earth"], ["Phobos", "Mars"], ["Deimos", "Mars"],
  ["Io", "Jupiter"], ["Europa", "Jupiter"], ["Ganymede", "Jupiter"], ["Callisto", "Jupiter"], ["Amalthea", "Jupiter"], ["Himalia", "Jupiter"],
  ["Titan", "Saturn"], ["Rhea", "Saturn"], ["Iapetus", "Saturn"], ["Dione", "Saturn"], ["Tethys", "Saturn"], ["Enceladus", "Saturn"],
  ["Mimas", "Saturn"], ["Hyperion", "Saturn"], ["Phoebe", "Saturn"], ["Janus", "Saturn"],
  ["Titania", "Uranus"], ["Oberon", "Uranus"], ["Umbriel", "Uranus"], ["Ariel", "Uranus"], ["Miranda", "Uranus"],
  ["Triton", "Neptune"], ["Proteus", "Neptune"], ["Nereid", "Neptune"],
  ["Charon", "Pluto"], ["Nix", "Pluto"], ["Hydra", "Pluto"], ["Dysnomia", "Eris"],
  ["Pluto"], ["Eris"], ["Ceres"], ["Haumea"], ["Makemake"],
];

const moons: PickOption[] = MOONS.map(([name]) => ({
  id: name.toLowerCase(),
  name,
  aliases: name === "Moon" ? ["The Moon", "Luna", "Earth's moon"] : [],
}));

const presidents: PickOption[] = PRESIDENTS.map((p) => ({ id: p.id, name: p.name, aliases: p.aliases }));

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
  worldcup: {
    label: "Your team",
    placeholder: "Start typing a country",
    noMatch: "Pick a country from the list.",
    options: football,
    alphabetical: true,
  },
  element: {
    label: "Your element",
    placeholder: "Start typing an element",
    noMatch: "Pick an element from the list.",
    options: elements,
    alphabetical: true,
  },
  moon: {
    label: "Your moon",
    placeholder: "Start typing a moon",
    noMatch: "Pick a moon from the list.",
    options: moons,
    alphabetical: true,
  },
  president: {
    label: "Your president",
    placeholder: "Start typing a name",
    noMatch: "Pick a president from the list.",
    options: presidents,
    alphabetical: false,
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
