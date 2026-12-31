// Wildcard's categories, as rules on the animal list (used by build.mjs). Each rule gets a context `c` from build.mjs:
//   c.g(group)      every animal below a group in queries.mjs GROUPS, prehistoric ones included
//   c.live(set)     the set without prehistoric animals
//   c.pre, c.dino   prehistoric animals; dinosaurs (not birds)
//   c.status(code)  animals with an IUCN status (Wikidata item)
//   c.elton.bird, c.elton.mammal, c.pantheria, c.avonet   trait rows by animal (see build.mjs, step 5)
//   c.cat(id)       an earlier category's members
// and returns a Set of animal ids. Titles are what players see. Keep ids stable: saved games refer to them.

export const union = (...sets) => new Set(sets.flatMap((s) => [...s]));
export const inter = (a, b) => new Set([...a].filter((x) => b.has(x)));
export const minus = (a, ...bs) => new Set([...a].filter((x) => !bs.some((b) => b.has(x))));
/** @type {(s: any) => any} */
const num = (s) => (s == null || s === "" || s === "NA" || Number(s) === -999 ? null : Number(s));
const where = (rows, test) => new Set([...rows].filter(([, r]) => test(r)).map(([id]) => id));

// ── Animal groups ─────────────────────────────────────────────────────
// Big living groups leave out prehistoric animals (Megalodon isn't a Shark answer); the prehistoric categories
// (marked) have them. Pets, farm animals and group words (Eagle) join the living ones only.
// Perching birds that aren't songbirds, and the groups they're in.
const SUBOSCINES = [
  "Tyranni",
  "New Zealand wren",
  "Antbird",
  "Antpitta",
  "Asity",
  "Broadbill",
  "Cotinga",
  "Gnateater",
  "Manakin",
  "Ovenbird (family)",
  "Pitta",
  "Sharpbill",
  "Tapaculo",
  "Tityridae",
  "Tyrant flycatcher",
  "Woodcreeper",
  "Antthrush",
  "Sapayoa",
  "Calyptomenidae",
  "Eurylaimidae",
];
// Snipes and woodcocks. Wikidata doesn't file the snipes under Snipe, so by genus. (Painted-snipes give Snipe some of its places.)
const SNIPES = ["Snipe", "Woodcock", "Gallinago", "Austral snipe", "Jack snipe", "Painted-snipe"];
/** @type {[id: string, title: string, rule: (c: any) => any, options?: { prehistoric: boolean }][]} */
export const GROUP_CATEGORIES = [
  ["mammal", "Mammal", (c) => c.live(c.g("Mammalia"))],
  ["bird", "Bird", (c) => c.live(c.g("Aves"))],
  // Snakes too: Wikidata files the Snake article outside Reptilia.
  ["reptile", "Reptile", (c) => c.live(minus(union(c.g("Reptilia"), c.snake), c.g("Aves")))],
  // Lungfish and coelacanths are lobe-finned fish, a group with us in it, so they're added by name.
  [
    "fish",
    "Fish",
    (c) => c.live(union(c.g("Actinopterygii"), c.g("Chondrichthyes"), c.titled("Lungfish", "Coelacanth"), c.below("Hagfish", "Lamprey"))),
  ],
  ["insect", "Insect", (c) => c.live(c.g("Insecta"))],
  ["amphibian", "Amphibian", (c) => c.live(c.g("Amphibia"))],
  ["rodent", "Rodent", (c) => c.live(c.g("Rodentia"))],
  ["primate", "Primate", (c) => c.live(c.g("Primates"))],
  ["monkey", "Monkey", (c) => c.live(union(c.g("Cercopithecidae"), c.g("Platyrrhini")))],
  ["ape", "Ape", (c) => c.live(c.g("Hominoidea"))],
  ["carnivore", "Mammal in the order Carnivora", (c) => c.live(c.g("Carnivora"))],
  ["dog-family", "Member of the dog family", (c) => c.live(c.g("Canidae"))],
  ["cat-family", "Member of the cat family", (c) => c.live(c.g("Felidae"))],
  ["bear", "Bear", (c) => c.live(c.g("Ursidae"))],
  ["weasel-family", "Member of the weasel family", (c) => c.live(c.g("Mustelidae"))],
  ["seal", "Kind of seal, sea lion or walrus", (c) => c.live(c.g("Pinnipedia"))],
  ["whale", "Kind of whale, dolphin or porpoise", (c) => c.live(c.g("Cetacea"))],
  [
    "hoofed",
    "Hoofed mammal",
    // Whales are artiodactyls to biologists, but not hoofed; nor are the order articles themselves.
    (c) => c.live(minus(union(c.g("Artiodactyla"), c.g("Perissodactyla")), c.g("Cetacea"), c.titled("Artiodactyla", "Cetartiodactyla"))),
  ],
  ["bovid", "Kind of antelope, cattle, goat or sheep", (c) => c.live(c.g("Bovidae"))],
  ["deer", "Deer", (c) => c.live(c.g("Cervidae"))],
  ["horse-rhino-tapir", "Kind of horse, rhino or tapir", (c) => c.live(c.g("Perissodactyla"))],
  ["bat", "Bat", (c) => c.live(c.g("Chiroptera"))],
  ["squirrel", "Squirrel", (c) => c.live(c.g("Sciuridae"))],
  ["rabbit-hare", "Kind of rabbit or hare", (c) => c.live(c.g("Lagomorpha"))],
  ["snake", "Snake", (c) => c.live(c.snake)],
  ["lizard", "Lizard", (c) => c.live(minus(c.g("Squamata"), c.snake))],
  ["turtle", "Kind of turtle or tortoise", (c) => c.live(c.g("Testudines"))],
  ["crocodile", "Kind of crocodile or alligator", (c) => c.live(c.g("Crocodilia"))],
  ["frog", "Kind of frog or toad", (c) => c.live(c.g("Anura"))],
  ["salamander", "Kind of salamander or newt", (c) => c.live(c.g("Caudata"))],
  ["shark", "Shark", (c) => c.live(c.g("Selachimorpha"))],
  ["ray", "Kind of ray or skate", (c) => c.live(c.g("Batomorphi"))],
  ["salmon-trout", "Kind of salmon or trout", (c) => c.live(c.g("Salmonidae"))],
  ["tuna-mackerel", "Kind of tuna or mackerel", (c) => c.live(union(c.g("Scombridae"), c.titled("Mackerel")))],
  // Perching birds but the suboscines: Wikidata files many songbird families straight under the order, not Passeri.
  [
    "songbird",
    "Songbird",
    (c) => c.live(minus(union(c.g("Passeri"), c.g("Passeriformes")), c.below(...SUBOSCINES), c.titled("Passerine"))),
  ],
  ["parrot", "Parrot", (c) => c.live(c.g("Psittaciformes"))],
  [
    "bird-of-prey",
    "Bird of prey",
    (c) => c.live(union(c.g("Accipitriformes"), c.g("Falconiformes"), c.g("Strigiformes"), c.g("Cathartidae"))),
  ],
  ["owl", "Owl", (c) => c.live(c.g("Strigiformes"))],
  ["duck-goose-swan", "Kind of duck, goose or swan", (c) => c.live(c.g("Anatidae"))],
  // Hunters' game birds too, by family, as US hunting law lists them (50 CFR 20.11), but not its cranes and rails.
  ["game-bird", "Game bird", (c) => c.live(union(c.g("Galliformes"), c.g("Anatidae"), c.g("Columbidae"), c.below(...SNIPES)))],
  // Wikidata doesn't file the dodo and solitaire under the pigeons, though they are pigeons.
  ["pigeon-dove", "Kind of pigeon or dove", (c) => c.live(union(c.g("Columbidae"), c.titled("Dodo", "Rodrigues solitaire")))],
  ["crow-family", "Member of the crow family", (c) => c.live(c.g("Corvidae"))],
  ["shorebird-gull", "Kind of shorebird or gull", (c) => c.live(c.g("Charadriiformes"))],
  ["heron-egret", "Kind of heron or egret", (c) => c.live(c.g("Ardeidae"))],
  ["penguin", "Penguin", (c) => c.live(c.g("Sphenisciformes"))],
  ["butterfly-moth", "Kind of butterfly or moth", (c) => c.live(c.g("Lepidoptera"))],
  ["beetle", "Beetle", (c) => c.live(c.g("Coleoptera"))],
  ["ant-bee-wasp", "Kind of ant, bee or wasp", (c) => c.live(c.g("Hymenoptera"))],
  ["spider", "Spider", (c) => c.live(c.g("Araneae"))],
  ["arachnid", "Arachnid", (c) => c.live(c.g("Arachnida"))],
  // Wikidata files some crustacean groups (brine and fairy shrimp, copepods) outside Crustacea.
  [
    "crustacean",
    "Crustacean",
    (c) =>
      c.live(
        union(c.g("Crustacea"), c.below("Branchiopoda", "Copepod", "Ostracod", "Barnacle", "Remipedia", "Cephalocarida", "Branchiura")),
      ),
  ],
  ["mollusc", "Mollusc", (c) => c.live(c.g("Mollusca"))],
  ["cephalopod", "Octopus, squid or other cephalopod", (c) => c.live(c.g("Cephalopoda"))],
  // Every animal on the list that isn't a vertebrate (so the long tail of Latin-named invertebrates is in).
  // Not the vertebrate categories either, for the few Wikidata files outside Vertebrata (Snake).
  [
    "no-backbone",
    "Animal with no backbone",
    (c) =>
      c.live(
        minus(c.everything, c.g("Vertebrata"), ...["mammal", "bird", "reptile", "fish", "amphibian"].map(c.cat), c.titled(...c.tooWide)),
      ),
  ],
  ["dinosaur", "Dinosaur", (c) => c.dino, { prehistoric: true }],
  ["prehistoric", "Prehistoric animal", (c) => c.pre, { prehistoric: true }],
  ["prehistoric-mammal", "Prehistoric mammal", (c) => inter(c.pre, c.g("Mammalia")), { prehistoric: true }],
  [
    "prehistoric-reptile",
    "Prehistoric reptile (not a dinosaur)",
    (c) => minus(inter(c.pre, union(c.g("Reptilia"), c.g("Pterosauria"))), c.g("Dinosauria")),
    { prehistoric: true },
  ],
  ["pterosaur", "Pterosaur", (c) => c.g("Pterosauria"), { prehistoric: true }],
];

// ── Breeds (scored by their own fame) ─────────────────────────────────
// Breed kinds (queries.mjs BREEDS) → category. Dogs include varieties (Pomeranian) and crossbreeds (Labradoodle).
export const BREED_CATEGORIES = [
  ["dog-breed", "Dog breed", "Q39367 Q15852455 Q38547 Q7228510"],
  ["horse-breed", "Horse breed", "Q1160573"],
  ["cat-breed", "Cat breed", "Q43577"],
];
// Filed as breeds in Wikidata but not breeds: mixed or no breed, and a mutation. They still count as dogs and cats.
// The word a group category is named for, where it isn't one of the category's own groups (those are found from its
// rule): not an answer to its own category, as "Too broad" ("Monkey" for Monkey). Category id → titles.
// Categories whose own group still counts: Penguin has too few known penguins without it.
export const OWN_COUNTS = new Set(["penguin"]);
export const CATEGORY_WORDS = {
  monkey: ["Monkey"],
  "game-bird": ["Galliformes"],
  snake: ["Snake"],
  lizard: ["Lizard"],
  dinosaur: ["Dinosaur"],
  pterosaur: ["Pterosaur"],
};

export const NOT_BREEDS = new Set([
  "Mongrel",
  "African village dog",
  "Poodle crossbreed",
  "Moggy",
  "Domestic short-haired cat",
  "Domestic long-haired cat",
  "Rex mutation",
  "Squitten",
  "List of U.S. state dogs",
]);

// ── Conservation and traits ───────────────────────────────────────────
// IUCN statuses in Wikidata.
const EN = "Q96377276";
const CR = "Q219127";
const VU = "Q278113";
const EX = "Q237350";
// Endangered means any IUCN "threatened" status (Vulnerable and up): no one knows the difference between them.
const endangered = (c) => union(c.status(VU), c.status(EN), c.status(CR));
const elton = (rows, test) => (c) => where(rows(c), test);
const bird = (c) => c.elton.bird;
const mam = (c) => c.elton.mammal;
const pan = (c) => c.pantheria;
const avo = (c) => c.avonet;
const sum = (r, keys) => keys.reduce((t, k) => t + (num(r[k]) ?? 0), 0);

// Categories kept only for saved games and Daily lineups, never picked again: Endangered took them in.
export const RETIRED = ["critically-endangered", "vulnerable"];

/** @type {[id: string, title: string, kind: string, rule: (c: any) => any][]} */
export const TRAIT_CATEGORIES = [
  ["endangered", "Endangered animal", "status", endangered],
  ["critically-endangered", "Critically endangered animal", "status", (c) => c.status(CR)],
  ["vulnerable", "Vulnerable animal", "status", (c) => c.status(VU)],
  ["endangered-mammal", "Endangered mammal", "status", (c) => inter(endangered(c), c.cat("mammal"))],
  ["endangered-bird", "Endangered bird", "status", (c) => inter(endangered(c), c.cat("bird"))],
  ["extinct", "Animal extinct since 1500", "status", (c) => c.status(EX)],

  // Mammals: EltonTraits (activity, diet, where it feeds, weight) and PanTHERIA (life history, range).
  ["nocturnal-mammal", "Nocturnal mammal", "mammal", elton(mam, (r) => r["Activity-Nocturnal"] === "1" && r["Activity-Diurnal"] === "0")],
  [
    "daytime-mammal",
    "Mammal that's active during the day",
    "mammal",
    elton(mam, (r) => r["Activity-Diurnal"] === "1" && r["Activity-Nocturnal"] === "0"),
  ],
  [
    "plant-eating-mammal",
    "Plant-eating mammal",
    "mammal",
    elton(mam, (r) => sum(r, ["Diet-Fruit", "Diet-Nect", "Diet-Seed", "Diet-PlantO"]) >= 90),
  ],
  [
    "meat-eating-mammal",
    "Meat-eating mammal",
    "mammal",
    elton(mam, (r) => sum(r, ["Diet-Vend", "Diet-Vect", "Diet-Vfish", "Diet-Vunk", "Diet-Scav"]) >= 70),
  ],
  // EltonTraits' invertebrates include krill and squid, so whales and seals are out.
  [
    "insect-eating-mammal",
    "Insect-eating mammal",
    "mammal",
    (c) =>
      minus(
        where(mam(c), (r) => (num(r["Diet-Inv"]) ?? 0) >= 70),
        c.g("Cetacea"),
        c.g("Pinnipedia"),
      ),
  ],
  ["fruit-eating-mammal", "Fruit-eating mammal", "mammal", elton(mam, (r) => (num(r["Diet-Fruit"]) ?? 0) >= 50)],
  ["tree-mammal", "Tree-dwelling mammal", "mammal", elton(mam, (r) => r["ForStrat-Value"] === "Ar")],
  ["marine-mammal", "Marine mammal", "mammal", elton(mam, (r) => r["ForStrat-Value"] === "M")],
  ["mammal-over-100kg", "Mammal over 100 kg", "mammal", elton(mam, (r) => (num(r["BodyMass-Value"]) ?? 0) >= 100_000)],
  ["mammal-over-1t", "Mammal over 1 tonne", "mammal", elton(mam, (r) => (num(r["BodyMass-Value"]) ?? 0) >= 1_000_000)],
  [
    "mammal-under-100g",
    "Mammal under 100 g",
    "mammal",
    elton(mam, (r) => (num(r["BodyMass-Value"]) ?? 0) > 0 && num(r["BodyMass-Value"]) <= 100),
  ],
  ["solitary-mammal", "Mammal that lives alone", "mammal", elton(pan, (r) => num(r["10-2_SocialGrpSize"]) === 1)],
  ["long-lived-mammal", "Mammal that can live 30+ years", "mammal", elton(pan, (r) => (num(r["17-1_MaxLongevity_m"]) ?? 0) >= 360)],
  ["big-litter-mammal", "Mammal with litters of 5 or more", "mammal", elton(pan, (r) => (num(r["15-1_LitterSize"]) ?? 0) >= 5)],
  [
    "long-pregnancy-mammal",
    "Mammal that's pregnant for about 9 months or more",
    "mammal",
    elton(pan, (r) => (num(r["9-1_GestationLen_d"]) ?? 0) >= 270),
  ],
  ["far-north-mammal", "Mammal found in the far north", "mammal", elton(pan, (r) => (num(r["26-2_GR_MaxLat_dd"]) ?? -99) > 60)],
  [
    "tropical-mammal",
    "Tropical mammal",
    "mammal",
    elton(
      pan,
      (r) => num(r["26-2_GR_MaxLat_dd"]) != null && num(r["26-2_GR_MaxLat_dd"]) < 23.5 && (num(r["26-3_GR_MinLat_dd"]) ?? 0) > -23.5,
    ),
  ],
  [
    "southern-mammal",
    "Mammal found only south of the equator",
    "mammal",
    elton(pan, (r) => num(r["26-2_GR_MaxLat_dd"]) != null && num(r["26-2_GR_MaxLat_dd"]) < 0),
  ],

  // Birds: EltonTraits (night, diet, where it feeds, weight) and AVONET (habitat, niche, migration, shape, range).
  ["nocturnal-bird", "Nocturnal bird", "bird", elton(bird, (r) => r.Nocturnal === "1")],
  ["seed-eating-bird", "Seed-eating bird", "bird", elton(bird, (r) => r["Diet-5Cat"] === "PlantSeed")],
  ["fruit-nectar-bird", "Bird that eats fruit or nectar", "bird", elton(bird, (r) => r["Diet-5Cat"] === "FruiNect")],
  ["meat-eating-bird", "Bird that eats fish or other animals", "bird", elton(bird, (r) => r["Diet-5Cat"] === "VertFishScav")],
  ["omnivorous-bird", "Omnivorous bird", "bird", elton(avo, (r) => r["Trophic.Niche"] === "Omnivore")],
  ["insect-eating-bird", "Insect-eating bird", "bird", elton(avo, (r) => r["Trophic.Niche"] === "Invertivore")],
  [
    "plant-eating-bird",
    "Plant-eating bird",
    "bird",
    elton(avo, (r) => r["Trophic.Niche"] === "Herbivore aquatic" || r["Trophic.Niche"] === "Herbivore terrestrial"),
  ],
  ["seabird", "Bird that lives out at sea", "bird", elton(bird, (r) => r.PelagicSpecialist === "1")],
  ["diving-bird", "Bird that dives underwater for food", "bird", elton(bird, (r) => (num(r["ForStrat-watbelowsurf"]) ?? 0) >= 50)],
  ["ground-bird", "Ground-feeding bird", "bird", elton(bird, (r) => (num(r["ForStrat-ground"]) ?? 0) >= 70)],
  ["bird-over-1kg", "Bird over 1 kg", "bird", elton(bird, (r) => (num(r["BodyMass-Value"]) ?? 0) >= 1000)],
  ["forest-bird", "Forest bird", "bird", elton(avo, (r) => r.Habitat === "Forest")],
  ["grassland-bird", "Grassland bird", "bird", elton(avo, (r) => r.Habitat === "Grassland")],
  ["wetland-bird", "Wetland bird", "bird", elton(avo, (r) => r.Habitat === "Wetland")],
  ["shrubland-bird", "Shrubland bird", "bird", elton(avo, (r) => r.Habitat === "Shrubland")],
  ["woodland-bird", "Woodland bird", "bird", elton(avo, (r) => r.Habitat === "Woodland")],
  ["city-farm-bird", "City or farmland bird", "bird", elton(avo, (r) => r.Habitat === "Human Modified")],
  ["migratory-bird", "Migratory bird", "bird", elton(avo, (r) => r.Migration === "3")],
  ["resident-bird", "Bird that never migrates", "bird", elton(avo, (r) => r.Migration === "1")],
  ["long-tailed-bird", "Long-tailed bird", "bird", elton(avo, (r) => (num(r["Tail.Length"]) ?? 0) > (num(r["Wing.Length"]) ?? Infinity))],
  [
    "long-billed-bird",
    "Long-billed bird",
    "bird",
    elton(avo, (r) => (num(r["Beak.Length_Culmen"]) ?? 0) > 1.5 * (num(r["Tarsus.Length"]) ?? Infinity)),
  ],
  ["arctic-bird", "Arctic bird", "bird", elton(avo, (r) => (num(r["Max.Latitude"]) ?? 0) > 65)],
  [
    "tiny-range-bird",
    "Bird found only in a tiny area",
    "bird",
    // Seabirds' ranges (penguins, storm petrels, frigatebirds) are only their nesting islands, though they roam
    // whole oceans.
    (c) =>
      minus(
        where(avo(c), (r) => (num(r["Range.Size"]) ?? 0) > 0 && num(r["Range.Size"]) < 50_000),
        c.g("Sphenisciformes"),
        c.cat("seabird"),
      ),
  ],
];

// ── Names ─────────────────────────────────────────────────────────────
// The rules are in src/games/wildcard/nameRules.ts, which the game checks typed names against too. An animal is in
// one for its card's name (what counts it as known or famous), or for any English name it has ("Grey wolf" makes
// Wolf a Grey answer, though only when that's the name typed).
export { NAME_RULES } from "../../src/games/wildcard/nameRules.ts";
// Named after a person: "<Name>'s", but not the few where the owner is an animal, a body part or a myth (Lion's
// mane, Death's-head). Tested on names as written (the "'s" is lost in a typed name), so the game doesn't check it.
export const NAMED_AFTER_PERSON = /(?<!\b(?:Lion|Death|Devil|Dead man|Venus|Neptune))'s\b/;
export const PERSON_NAME = ["person-name", "Named after a person"];
// The person rule's place among the name categories (after the colors).
export const PERSON_NAME_AT = 8;

// ── Places ────────────────────────────────────────────────────────────
// For each country, these kinds become categories when they pass the bar (40 known animals, 10 famous).
export const PLACE_BAR = { known: 40, famous: 10 };
// Each country gets "Found in…", plus the first narrower kind that clears the bar, so one country never fills
// many rounds.
/** @type {[kind: string, titleStart: string, rule: (animals: any, c?: any) => any][]} */
export const PLACE_KINDS = [["animal", "Found in", (s) => s]];
// Any country whose endangered animals clear the bar gets a round of them too.
/** @type {[kind: string, titleStart: string, rule: (animals: any, c?: any) => any]} */
export const ENDANGERED_PLACE = ["endangered", "Endangered animal found in", (s, c) => inter(s, c.cat("endangered"))];
// Two countries in one round, picked to be far apart: [kind, first country, second country].
export const PLACE_PAIRS = [
  ["mammal", "JP", "AU"],
  ["mammal", "KE", "IN"],
  ["mammal", "CA", "RU"],
  ["mammal", "BR", "ID"],
  ["mammal", "CN", "US"],
  ["mammal", "ZA", "AR"],
  ["mammal", "MG", "LK"],
  ["mammal", "MX", "TH"],
  ["mammal", "NO", "MN"],
  ["mammal", "PE", "TZ"],
  ["mammal", "GB", "BW"],
  ["mammal", "ES", "MY"],
  ["animal", "MG", "NZ"],
  ["animal", "IS", "EG"],
  ["animal", "GL", "FJ"],
  ["animal", "AQ", "CR"],
  ["animal", "IE", "EC"],
  ["animal", "CU", "NP"],
  ["animal", "FI", "MA"],
  ["animal", "PG", "CL"],
  ["animal", "IT", "UG"],
  ["animal", "TW", "NA"],
  ["animal", "GR", "VN"],
  ["animal", "KR", "GA"],
];
/** @type {[kind: string, titleStart: string, rule: (animals: any, c?: any) => any][]} */
export const NARROW_PLACE_KINDS = [
  ["mammal", "Mammal found in", (s, c) => inter(s, c.cat("mammal"))],
  ["herp", "Reptile or amphibian found in", (s, c) => inter(s, union(c.cat("reptile"), c.cat("amphibian")))],
  ["fish", "Fish found in", (s, c) => inter(s, c.cat("fish"))],
  ["invertebrate", "Invertebrate found in", (s, c) => inter(s, c.cat("no-backbone"))],
]; // Country names as players see them, where the ISO name is long or formal.
export const COUNTRY_NAMES = {
  US: "the United States",
  GB: "the United Kingdom",
  RU: "Russia",
  IR: "Iran",
  TZ: "Tanzania",
  VN: "Vietnam",
  CD: "the DR Congo",
  CG: "the Republic of the Congo",
  LA: "Laos",
  BO: "Bolivia",
  VE: "Venezuela",
  SY: "Syria",
  MD: "Moldova",
  KP: "North Korea",
  KR: "South Korea",
  BN: "Brunei",
  BS: "the Bahamas",
  FM: "Micronesia",
  FK: "the Falkland Islands",
  TW: "Taiwan",
  TR: "Turkey",
  CZ: "the Czech Republic",
  NL: "the Netherlands",
  PH: "the Philippines",
  AE: "the United Arab Emirates",
  DO: "the Dominican Republic",
  CF: "the Central African Republic",
  CI: "Ivory Coast",
  SZ: "Eswatini",
  MK: "North Macedonia",
  PS: "Palestine",
  GM: "the Gambia",
  SB: "the Solomon Islands",
  MH: "the Marshall Islands",
  KY: "the Cayman Islands",
  VG: "the British Virgin Islands",
  VI: "the US Virgin Islands",
  BQ: "the Caribbean Netherlands",
  VA: "Vatican City",
};

// ── Combos (the Daily's wild slot) ────────────────────────────────────
// c.place(iso) and c.continent(name) are the animals found there.
const saurus = (c) => new Set([...c.dino].filter((a) => c.name(a).endsWith("saurus")));
/** @type {[id: string, title: string, rule: (c: any) => any][]} */
export const COMBOS = [
  ["endangered-primate", "Endangered primate", (c) => inter(c.cat("primate"), c.cat("endangered"))],
  ["endangered-reptile", "Endangered reptile", (c) => inter(c.cat("reptile"), c.cat("endangered"))],
  ["endangered-shark-ray", "Endangered shark or ray", (c) => inter(union(c.cat("shark"), c.cat("ray")), c.cat("endangered"))],
  ["extinct-mammal", "Mammal extinct since 1500", (c) => inter(c.cat("mammal"), c.cat("extinct"))],
  ["mammal-of-africa", "Mammal found in Africa", (c) => inter(c.continent("Africa"), c.cat("mammal"))],
  ["mammal-of-south-america", "Mammal found in South America", (c) => inter(c.continent("South America"), c.cat("mammal"))],
  ["mammal-of-north-america", "Mammal found in North America", (c) => inter(c.continent("North America"), c.cat("mammal"))],
  ["bird-of-africa", "Bird found in Africa", (c) => inter(c.continent("Africa"), c.cat("bird"))],
  ["bird-of-prey-of-africa", "Bird of prey found in Africa", (c) => inter(c.continent("Africa"), c.cat("bird-of-prey"))],
  ["carnivore-of-asia", "Carnivore found in Asia", (c) => inter(c.continent("Asia"), c.cat("carnivore"))],
  ["snake-of-asia", "Snake found in Asia", (c) => inter(c.continent("Asia"), c.cat("snake"))],
  ["reptile-of-australia", "Reptile found in Australia", (c) => inter(c.place("AU"), c.cat("reptile"))],
  ["insect-of-north-america", "Insect found in North America", (c) => inter(c.continent("North America"), c.cat("insect"))],
  ["rodent-of-north-america", "Rodent found in North America", (c) => inter(c.continent("North America"), c.cat("rodent"))],
  // Name combos are filled with the names (see build.mjs), as their rules are name rules.
  ["bird-colour-name", "Bird with a color in its name", (c) => inter(c.cat("bird"), c.cat("colour-name"))],
  ["mammal-colour-name", "Mammal with a color in its name", (c) => inter(c.cat("mammal"), c.cat("colour-name"))],
  ["mammal-person-name", "Mammal named after a person", (c) => inter(c.cat("mammal"), c.cat("person-name"))],
  ["dino-saurus", 'Dinosaur ending in "-saurus"', saurus],
  ["dino-not-saurus", 'Dinosaur not ending in "-saurus"', (c) => minus(c.dino, saurus(c))],
  [
    "prehistoric-sea",
    "Prehistoric sea creature",
    (c) =>
      inter(
        c.pre,
        union(
          c.g("Actinopterygii"),
          c.g("Selachimorpha"),
          c.g("Ichthyosauria"),
          c.g("Plesiosauria"),
          c.g("Cetacea"),
          c.g("Cephalopoda"),
          c.g("Crustacea"),
          c.below(
            "Mosasaur",
            "Trilobite",
            "Placoderm",
            "Arthrodira",
            "Dunkleosteidae",
            "Eurypterid",
            "Radiodonta",
            "Thalattosuchia",
            "Nothosaur",
            "Placodontia",
          ),
        ),
      ),
  ],
];

// Categories with mostly the same answers share a group, so a Daily never has two of them.
export const OVERLAP_GROUPS = {
  amphibian: ["amphibian", "frog"],
  primate: ["primate", "monkey", "ape", "endangered-primate"],
  arachnid: ["arachnid", "spider"],
  dinosaur: ["dinosaur", "dino-saurus", "dino-not-saurus"],
  color: ["colour-name", "bird-colour-name", "mammal-colour-name"],
  endangered: ["endangered", "critically-endangered", "endangered-mammal", "endangered-bird"],
};

// Countries with place rounds: ones whose wildlife people can picture, so a round is never a shrug.
export const PLACES = new Set(
  `US CA MX CU CR PA BZ CO EC PE BR VE BO AR CL GL IS GB IE FR ES PT IT DE NL NO SE FI DK CH AT PL GR HR RO TR RU ZA KE TZ UG RW BW NA ZM ZW MG EG MA ET CD CM GA IN CN JP KR TW TH VN MY ID PH LK NP MN IL SA BD MM KH KZ AU NZ PG FJ AQ`.split(
    " ",
  ),
);

// Breeds have their own tiers, by rank within each list (dog, horse and cat breeds are read very differently, and none are rated): the
// share of each list in Famous, Common, Rare and Exotic, the rest Wildcard.
export const BREED_TIER_SHARES = [0.01, 0.07, 0.17, 0.3];

// Every other category has at least this many Famous answers, and this many Famous or Common: where too few are known
// enough, its best-known animals move up (lowering its cutoffs), so a round always has easy answers.
export const MIN_FAMOUS = 3;
export const MIN_EASY = 8;
