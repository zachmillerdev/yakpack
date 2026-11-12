// The lists players pick their answers from: countries, languages, US states, Olympic teams. A list holds every
// reasonable answer, not just the right ones, so the suggestions don't give anything away.
// Shared by the browser and the room server: keep it free of browser-only code.
import { COUNTRIES } from "../ballpark/countries";
import type { PickOption } from "../ballpark/pickers";
import { PRESIDENTS } from "../ballpark/presidents";

export type ListKind =
  | "country"
  | "language"
  | "state"
  | "olympic"
  | "worldcup"
  | "element"
  | "moon"
  | "president"
  | "pixar"
  | "disney"
  | "mcu"
  | "starwars"
  | "console";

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

// Films, for the box office categories: every released film in each series, so naming a real film that missed
// the top 8 is a fair wrong answer rather than an unknown one.
const pixar: PickOption[] = [
  { id: "toy-story", name: "Toy Story", aliases: [] },
  { id: "a-bug-s-life", name: "A Bug's Life", aliases: [] },
  { id: "toy-story-2", name: "Toy Story 2", aliases: [] },
  { id: "monsters-inc", name: "Monsters, Inc.", aliases: ["Monsters Inc"] },
  { id: "finding-nemo", name: "Finding Nemo", aliases: [] },
  { id: "the-incredibles", name: "The Incredibles", aliases: ["Incredibles"] },
  { id: "cars", name: "Cars", aliases: [] },
  { id: "ratatouille", name: "Ratatouille", aliases: [] },
  { id: "wall-e", name: "WALL-E", aliases: ["Wall-E", "Walle"] },
  { id: "up", name: "Up", aliases: [] },
  { id: "toy-story-3", name: "Toy Story 3", aliases: [] },
  { id: "cars-2", name: "Cars 2", aliases: [] },
  { id: "brave", name: "Brave", aliases: [] },
  { id: "monsters-university", name: "Monsters University", aliases: [] },
  { id: "inside-out", name: "Inside Out", aliases: [] },
  { id: "the-good-dinosaur", name: "The Good Dinosaur", aliases: [] },
  { id: "finding-dory", name: "Finding Dory", aliases: [] },
  { id: "cars-3", name: "Cars 3", aliases: [] },
  { id: "coco", name: "Coco", aliases: [] },
  { id: "incredibles-2", name: "Incredibles 2", aliases: [] },
  { id: "toy-story-4", name: "Toy Story 4", aliases: [] },
  { id: "onward", name: "Onward", aliases: [] },
  { id: "soul", name: "Soul", aliases: [] },
  { id: "luca", name: "Luca", aliases: [] },
  { id: "turning-red", name: "Turning Red", aliases: [] },
  { id: "lightyear", name: "Lightyear", aliases: [] },
  { id: "elemental", name: "Elemental", aliases: [] },
  { id: "inside-out-2", name: "Inside Out 2", aliases: [] },
  { id: "elio", name: "Elio", aliases: [] },
  { id: "hoppers", name: "Hoppers", aliases: [] },
  { id: "toy-story-5", name: "Toy Story 5", aliases: [] },
];

const disney: PickOption[] = [
  { id: "snow-white-and-the-seven-dwarfs", name: "Snow White and the Seven Dwarfs", aliases: [] },
  { id: "pinocchio", name: "Pinocchio", aliases: [] },
  { id: "fantasia", name: "Fantasia", aliases: [] },
  { id: "dumbo", name: "Dumbo", aliases: [] },
  { id: "bambi", name: "Bambi", aliases: [] },
  { id: "saludos-amigos", name: "Saludos Amigos", aliases: [] },
  { id: "the-three-caballeros", name: "The Three Caballeros", aliases: [] },
  { id: "make-mine-music", name: "Make Mine Music", aliases: [] },
  { id: "fun-and-fancy-free", name: "Fun and Fancy Free", aliases: [] },
  { id: "melody-time", name: "Melody Time", aliases: [] },
  { id: "the-adventures-of-ichabod-and-mr-toad", name: "The Adventures of Ichabod and Mr. Toad", aliases: [] },
  { id: "cinderella", name: "Cinderella", aliases: [] },
  { id: "alice-in-wonderland", name: "Alice in Wonderland", aliases: [] },
  { id: "peter-pan", name: "Peter Pan", aliases: [] },
  { id: "lady-and-the-tramp", name: "Lady and the Tramp", aliases: [] },
  { id: "sleeping-beauty", name: "Sleeping Beauty", aliases: [] },
  { id: "one-hundred-and-one-dalmatians", name: "One Hundred and One Dalmatians", aliases: ["101 Dalmatians"] },
  { id: "the-sword-in-the-stone", name: "The Sword in the Stone", aliases: [] },
  { id: "the-jungle-book", name: "The Jungle Book", aliases: [] },
  { id: "the-aristocats", name: "The Aristocats", aliases: [] },
  { id: "robin-hood", name: "Robin Hood", aliases: [] },
  { id: "the-many-adventures-of-winnie-the-pooh", name: "The Many Adventures of Winnie the Pooh", aliases: [] },
  { id: "the-rescuers", name: "The Rescuers", aliases: [] },
  { id: "the-fox-and-the-hound", name: "The Fox and the Hound", aliases: [] },
  { id: "the-black-cauldron", name: "The Black Cauldron", aliases: [] },
  { id: "the-great-mouse-detective", name: "The Great Mouse Detective", aliases: [] },
  { id: "oliver-company", name: "Oliver & Company", aliases: ["Oliver and Company"] },
  { id: "the-little-mermaid", name: "The Little Mermaid", aliases: [] },
  { id: "the-rescuers-down-under", name: "The Rescuers Down Under", aliases: [] },
  { id: "beauty-and-the-beast", name: "Beauty and the Beast", aliases: [] },
  { id: "aladdin", name: "Aladdin", aliases: [] },
  { id: "the-lion-king", name: "The Lion King", aliases: [] },
  { id: "pocahontas", name: "Pocahontas", aliases: [] },
  { id: "the-hunchback-of-notre-dame", name: "The Hunchback of Notre Dame", aliases: [] },
  { id: "hercules", name: "Hercules", aliases: [] },
  { id: "mulan", name: "Mulan", aliases: [] },
  { id: "tarzan", name: "Tarzan", aliases: [] },
  { id: "fantasia-2000", name: "Fantasia 2000", aliases: [] },
  { id: "dinosaur", name: "Dinosaur", aliases: [] },
  { id: "the-emperor-s-new-groove", name: "The Emperor's New Groove", aliases: [] },
  { id: "atlantis-the-lost-empire", name: "Atlantis: The Lost Empire", aliases: [] },
  { id: "lilo-stitch", name: "Lilo & Stitch", aliases: ["Lilo and Stitch"] },
  { id: "treasure-planet", name: "Treasure Planet", aliases: [] },
  { id: "brother-bear", name: "Brother Bear", aliases: [] },
  { id: "home-on-the-range", name: "Home on the Range", aliases: [] },
  { id: "chicken-little", name: "Chicken Little", aliases: [] },
  { id: "meet-the-robinsons", name: "Meet the Robinsons", aliases: [] },
  { id: "bolt", name: "Bolt", aliases: [] },
  { id: "the-princess-and-the-frog", name: "The Princess and the Frog", aliases: [] },
  { id: "tangled", name: "Tangled", aliases: [] },
  { id: "winnie-the-pooh", name: "Winnie the Pooh", aliases: [] },
  { id: "wreck-it-ralph", name: "Wreck-It Ralph", aliases: [] },
  { id: "frozen", name: "Frozen", aliases: [] },
  { id: "big-hero-6", name: "Big Hero 6", aliases: [] },
  { id: "zootopia", name: "Zootopia", aliases: [] },
  { id: "moana", name: "Moana", aliases: [] },
  { id: "ralph-breaks-the-internet", name: "Ralph Breaks the Internet", aliases: [] },
  { id: "frozen-2", name: "Frozen 2", aliases: ["Frozen II"] },
  { id: "raya-and-the-last-dragon", name: "Raya and the Last Dragon", aliases: [] },
  { id: "encanto", name: "Encanto", aliases: [] },
  { id: "strange-world", name: "Strange World", aliases: [] },
  { id: "wish", name: "Wish", aliases: [] },
  { id: "moana-2", name: "Moana 2", aliases: [] },
  { id: "zootopia-2", name: "Zootopia 2", aliases: [] },
];

const mcu: PickOption[] = [
  { id: "iron-man", name: "Iron Man", aliases: [] },
  { id: "the-incredible-hulk", name: "The Incredible Hulk", aliases: [] },
  { id: "iron-man-2", name: "Iron Man 2", aliases: [] },
  { id: "thor", name: "Thor", aliases: [] },
  { id: "captain-america-the-first-avenger", name: "Captain America: The First Avenger", aliases: [] },
  { id: "the-avengers", name: "The Avengers", aliases: ["Avengers", "Marvel's The Avengers"] },
  { id: "iron-man-3", name: "Iron Man 3", aliases: [] },
  { id: "thor-the-dark-world", name: "Thor: The Dark World", aliases: [] },
  { id: "captain-america-the-winter-soldier", name: "Captain America: The Winter Soldier", aliases: [] },
  { id: "guardians-of-the-galaxy", name: "Guardians of the Galaxy", aliases: [] },
  { id: "avengers-age-of-ultron", name: "Avengers: Age of Ultron", aliases: ["Age of Ultron"] },
  { id: "ant-man", name: "Ant-Man", aliases: [] },
  { id: "captain-america-civil-war", name: "Captain America: Civil War", aliases: ["Civil War"] },
  { id: "doctor-strange", name: "Doctor Strange", aliases: [] },
  { id: "guardians-of-the-galaxy-vol-2", name: "Guardians of the Galaxy Vol. 2", aliases: [] },
  { id: "spider-man-homecoming", name: "Spider-Man: Homecoming", aliases: ["Homecoming"] },
  { id: "thor-ragnarok", name: "Thor: Ragnarok", aliases: ["Ragnarok"] },
  { id: "black-panther", name: "Black Panther", aliases: [] },
  { id: "avengers-infinity-war", name: "Avengers: Infinity War", aliases: ["Infinity War"] },
  { id: "ant-man-and-the-wasp", name: "Ant-Man and the Wasp", aliases: [] },
  { id: "captain-marvel", name: "Captain Marvel", aliases: [] },
  { id: "avengers-endgame", name: "Avengers: Endgame", aliases: ["Endgame"] },
  { id: "spider-man-far-from-home", name: "Spider-Man: Far From Home", aliases: ["Far From Home"] },
  { id: "black-widow", name: "Black Widow", aliases: [] },
  { id: "shang-chi-and-the-legend-of-the-ten-rings", name: "Shang-Chi and the Legend of the Ten Rings", aliases: ["Shang-Chi"] },
  { id: "eternals", name: "Eternals", aliases: [] },
  { id: "spider-man-no-way-home", name: "Spider-Man: No Way Home", aliases: ["No Way Home"] },
  { id: "doctor-strange-in-the-multiverse-of-madness", name: "Doctor Strange in the Multiverse of Madness", aliases: [] },
  { id: "thor-love-and-thunder", name: "Thor: Love and Thunder", aliases: [] },
  { id: "black-panther-wakanda-forever", name: "Black Panther: Wakanda Forever", aliases: ["Wakanda Forever"] },
  { id: "ant-man-and-the-wasp-quantumania", name: "Ant-Man and the Wasp: Quantumania", aliases: [] },
  { id: "guardians-of-the-galaxy-vol-3", name: "Guardians of the Galaxy Vol. 3", aliases: [] },
  { id: "the-marvels", name: "The Marvels", aliases: [] },
  { id: "deadpool-wolverine", name: "Deadpool & Wolverine", aliases: ["Deadpool and Wolverine"] },
  { id: "captain-america-brave-new-world", name: "Captain America: Brave New World", aliases: [] },
  { id: "thunderbolts", name: "Thunderbolts*", aliases: ["Thunderbolts"] },
  { id: "the-fantastic-four-first-steps", name: "The Fantastic Four: First Steps", aliases: ["Fantastic Four", "The Fantastic Four"] },
  { id: "spider-man-brand-new-day", name: "Spider-Man: Brand New Day", aliases: ["Brand New Day"] },
];

const starwars: PickOption[] = [
  { id: "star-wars-a-new-hope", name: "Star Wars: A New Hope", aliases: ["A New Hope", "Star Wars", "Episode IV", "Episode 4"] },
  { id: "the-empire-strikes-back", name: "The Empire Strikes Back", aliases: ["Empire Strikes Back", "Episode V", "Episode 5"] },
  { id: "return-of-the-jedi", name: "Return of the Jedi", aliases: ["Episode VI", "Episode 6"] },
  { id: "the-phantom-menace", name: "The Phantom Menace", aliases: ["Episode I", "Episode 1"] },
  { id: "attack-of-the-clones", name: "Attack of the Clones", aliases: ["Episode II", "Episode 2"] },
  { id: "revenge-of-the-sith", name: "Revenge of the Sith", aliases: ["Episode III", "Episode 3"] },
  { id: "the-force-awakens", name: "The Force Awakens", aliases: ["Episode VII", "Episode 7"] },
  { id: "the-last-jedi", name: "The Last Jedi", aliases: ["Episode VIII", "Episode 8"] },
  { id: "the-rise-of-skywalker", name: "The Rise of Skywalker", aliases: ["Episode IX", "Episode 9"] },
  { id: "star-wars-the-clone-wars", name: "Star Wars: The Clone Wars", aliases: ["The Clone Wars", "Clone Wars"] },
  { id: "rogue-one", name: "Rogue One", aliases: ["Rogue One: A Star Wars Story"] },
  { id: "solo", name: "Solo", aliases: ["Solo: A Star Wars Story"] },
  { id: "the-mandalorian-and-grogu", name: "The Mandalorian and Grogu", aliases: ["Mandalorian and Grogu", "The Mandalorian"] },
];

/** Game consoles, home and handheld. Game Boy and Game Boy Color are one entry (sales are counted together). */
const consoles: PickOption[] = [
  { id: "playstation-2", name: "PlayStation 2", aliases: ["PS2"] },
  { id: "nintendo-switch", name: "Nintendo Switch", aliases: ["Switch", "Switch 1"] },
  { id: "nintendo-ds", name: "Nintendo DS", aliases: ["DS", "DS Lite", "DSi"] },
  { id: "game-boy", name: "Game Boy", aliases: ["Game Boy Color", "GBC", "GB", "Gameboy", "Gameboy Color"] },
  { id: "playstation-4", name: "PlayStation 4", aliases: ["PS4"] },
  { id: "playstation", name: "PlayStation", aliases: ["PS1", "PSX", "PS One", "PlayStation 1"] },
  { id: "wii", name: "Wii", aliases: ["Nintendo Wii"] },
  { id: "playstation-5", name: "PlayStation 5", aliases: ["PS5"] },
  { id: "playstation-3", name: "PlayStation 3", aliases: ["PS3"] },
  { id: "xbox-360", name: "Xbox 360", aliases: ["360"] },
  { id: "game-boy-advance", name: "Game Boy Advance", aliases: ["GBA", "Gameboy Advance"] },
  { id: "playstation-portable", name: "PlayStation Portable", aliases: ["PSP"] },
  { id: "nintendo-3ds", name: "Nintendo 3DS", aliases: ["3DS", "2DS"] },
  { id: "nintendo-entertainment-system", name: "Nintendo Entertainment System", aliases: ["NES", "Famicom"] },
  { id: "xbox-one", name: "Xbox One", aliases: [] },
  { id: "super-nintendo", name: "Super Nintendo", aliases: ["SNES", "Super Nintendo Entertainment System", "Super Famicom"] },
  { id: "xbox-series-x-s", name: "Xbox Series X/S", aliases: ["Xbox Series X", "Xbox Series S"] },
  { id: "nintendo-64", name: "Nintendo 64", aliases: ["N64"] },
  { id: "sega-genesis", name: "Sega Genesis", aliases: ["Genesis", "Mega Drive", "Sega Mega Drive"] },
  { id: "atari-2600", name: "Atari 2600", aliases: ["Atari"] },
  { id: "xbox", name: "Xbox", aliases: ["Original Xbox"] },
  { id: "nintendo-switch-2", name: "Nintendo Switch 2", aliases: ["Switch 2"] },
  { id: "gamecube", name: "GameCube", aliases: ["Nintendo GameCube"] },
  { id: "meta-quest-2", name: "Meta Quest 2", aliases: ["Quest 2", "Oculus Quest 2"] },
  { id: "playstation-vita", name: "PlayStation Vita", aliases: ["PS Vita", "Vita"] },
  { id: "game-gear", name: "Game Gear", aliases: ["Sega Game Gear"] },
  { id: "wii-u", name: "Wii U", aliases: [] },
  { id: "sega-master-system", name: "Sega Master System", aliases: ["Master System"] },
  { id: "turbografx-16", name: "TurboGrafx-16", aliases: ["PC Engine"] },
  { id: "sega-saturn", name: "Sega Saturn", aliases: ["Saturn"] },
  { id: "dreamcast", name: "Dreamcast", aliases: ["Sega Dreamcast"] },
  { id: "steam-deck", name: "Steam Deck", aliases: [] },
  { id: "intellivision", name: "Intellivision", aliases: [] },
  { id: "colecovision", name: "ColecoVision", aliases: [] },
  { id: "atari-lynx", name: "Atari Lynx", aliases: ["Lynx"] },
  { id: "3do", name: "3DO", aliases: [] },
  { id: "n-gage", name: "N-Gage", aliases: ["Nokia N-Gage"] },
  { id: "virtual-boy", name: "Virtual Boy", aliases: ["Nintendo Virtual Boy"] },
  { id: "atari-jaguar", name: "Atari Jaguar", aliases: ["Jaguar"] },
  { id: "neo-geo", name: "Neo Geo", aliases: [] },
  { id: "ouya", name: "Ouya", aliases: [] },
];

const film = (options: PickOption[]): PickListInfo => ({
  label: "Your movie",
  placeholder: "Start typing a movie",
  noMatch: "Pick a movie from the list.",
  options,
  alphabetical: true,
});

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
  pixar: film(pixar),
  disney: film(disney),
  mcu: film(mcu),
  starwars: film(starwars),
  console: {
    label: "Your console",
    placeholder: "Start typing a console",
    noMatch: "Pick a console from the list.",
    options: consoles,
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
