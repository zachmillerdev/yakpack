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
const num = (s) => (s == null || s === "" || s === "NA" || Number(s) === -999 ? null : Number(s));
const where = (rows, test) => new Set([...rows].filter(([, r]) => test(r)).map(([id]) => id));

// ── Animal groups ─────────────────────────────────────────────────────
// Big living groups leave out prehistoric animals (Megalodon isn't a Shark answer); the prehistoric categories
// (marked) have them. Pets, farm animals and group words (Eagle) join the living ones only.
export const GROUP_CATEGORIES = [
  ["mammal", "Mammal", (c) => c.live(c.g("Mammalia"))],
  ["bird", "Bird", (c) => c.live(c.g("Aves"))],
  // Snakes too: Wikidata files the Snake article outside Reptilia.
  ["reptile", "Reptile", (c) => c.live(minus(union(c.g("Reptilia"), c.snake), c.g("Aves")))],
  // Lungfish and coelacanths are lobe-finned fish, a group with us in it, so they're added by name.
  ["fish", "Fish", (c) => c.live(union(c.g("Actinopterygii"), c.g("Chondrichthyes"), c.titled("Lungfish", "Coelacanth")))],
  ["insect", "Insect", (c) => c.live(c.g("Insecta"))],
  ["amphibian", "Amphibian", (c) => c.live(c.g("Amphibia"))],
  ["rodent", "Rodent", (c) => c.live(c.g("Rodentia"))],
  ["primate", "Primate", (c) => c.live(c.g("Primates"))],
  ["monkey", "Monkey", (c) => c.live(union(c.g("Cercopithecidae"), c.g("Platyrrhini")))],
  ["ape", "Ape", (c) => c.live(c.g("Hominoidea"))],
  ["carnivore", "Carnivore (the mammal order)", (c) => c.live(c.g("Carnivora"))],
  ["dog-family", "Member of the dog family", (c) => c.live(c.g("Canidae"))],
  ["cat-family", "Member of the cat family", (c) => c.live(c.g("Felidae"))],
  ["bear", "Bear", (c) => c.live(c.g("Ursidae"))],
  ["weasel-family", "Member of the weasel family", (c) => c.live(c.g("Mustelidae"))],
  ["seal", "Seal, sea lion or walrus", (c) => c.live(c.g("Pinnipedia"))],
  ["whale", "Whale, dolphin or porpoise", (c) => c.live(c.g("Cetacea"))],
  [
    "hoofed",
    "Hoofed mammal",
    // Whales are artiodactyls to biologists, but not hoofed; nor are the order articles themselves.
    (c) => c.live(minus(union(c.g("Artiodactyla"), c.g("Perissodactyla")), c.g("Cetacea"), c.titled("Artiodactyla", "Cetartiodactyla"))),
  ],
  ["bovid", "Antelope, cattle, goat or sheep", (c) => c.live(c.g("Bovidae"))],
  ["deer", "Deer", (c) => c.live(c.g("Cervidae"))],
  ["horse-rhino-tapir", "Horse, rhino or tapir", (c) => c.live(c.g("Perissodactyla"))],
  ["bat", "Bat", (c) => c.live(c.g("Chiroptera"))],
  ["squirrel", "Squirrel", (c) => c.live(c.g("Sciuridae"))],
  ["rabbit-hare", "Rabbit or hare", (c) => c.live(c.g("Lagomorpha"))],
  ["snake", "Snake", (c) => c.live(c.snake)],
  ["lizard", "Lizard", (c) => c.live(minus(c.g("Squamata"), c.snake))],
  ["turtle", "Turtle or tortoise", (c) => c.live(c.g("Testudines"))],
  ["crocodile", "Crocodile or alligator", (c) => c.live(c.g("Crocodilia"))],
  ["frog", "Frog or toad", (c) => c.live(c.g("Anura"))],
  ["salamander", "Salamander or newt", (c) => c.live(c.g("Caudata"))],
  ["shark", "Shark", (c) => c.live(c.g("Selachimorpha"))],
  ["ray", "Ray or skate", (c) => c.live(c.g("Batomorphi"))],
  ["salmon-trout", "Salmon or trout", (c) => c.live(c.g("Salmonidae"))],
  ["tuna-mackerel", "Tuna or mackerel", (c) => c.live(c.g("Scombridae"))],
  ["songbird", "Songbird", (c) => c.live(c.g("Passeri"))],
  ["parrot", "Parrot", (c) => c.live(c.g("Psittaciformes"))],
  [
    "bird-of-prey",
    "Bird of prey",
    (c) => c.live(union(c.g("Accipitriformes"), c.g("Falconiformes"), c.g("Strigiformes"), c.g("Cathartidae"))),
  ],
  ["owl", "Owl", (c) => c.live(c.g("Strigiformes"))],
  ["duck-goose-swan", "Duck, goose or swan", (c) => c.live(c.g("Anatidae"))],
  ["game-bird", "Game bird", (c) => c.live(c.g("Galliformes"))],
  ["pigeon-dove", "Pigeon or dove", (c) => c.live(c.g("Columbidae"))],
  ["crow-family", "Member of the crow family", (c) => c.live(c.g("Corvidae"))],
  ["shorebird-gull", "Shorebird or gull", (c) => c.live(c.g("Charadriiformes"))],
  ["heron-egret", "Heron or egret", (c) => c.live(c.g("Ardeidae"))],
  ["penguin", "Penguin", (c) => c.live(c.g("Sphenisciformes"))],
  ["butterfly-moth", "Butterfly or moth", (c) => c.live(c.g("Lepidoptera"))],
  ["beetle", "Beetle", (c) => c.live(c.g("Coleoptera"))],
  ["ant-bee-wasp", "Ant, bee or wasp", (c) => c.live(c.g("Hymenoptera"))],
  ["spider", "Spider", (c) => c.live(c.g("Araneae"))],
  ["arachnid", "Arachnid", (c) => c.live(c.g("Arachnida"))],
  ["crustacean", "Crustacean", (c) => c.live(c.g("Crustacea"))],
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
// Breed kind (queries.mjs BREEDS) → category.
export const BREED_CATEGORIES = [
  ["dog-breed", "Dog breed", "Q39367"],
  ["horse-breed", "Horse breed", "Q1160573"],
  ["cat-breed", "Cat breed", "Q43577"],
];

// ── Conservation and traits ───────────────────────────────────────────
// IUCN statuses in Wikidata.
const EN = "Q96377276";
const CR = "Q219127";
const VU = "Q278113";
const EX = "Q237350";
const endangered = (c) => union(c.status(EN), c.status(CR));
const elton = (rows, test) => (c) => where(rows(c), test);
const bird = (c) => c.elton.bird;
const mam = (c) => c.elton.mammal;
const pan = (c) => c.pantheria;
const avo = (c) => c.avonet;
const sum = (r, keys) => keys.reduce((t, k) => t + (num(r[k]) ?? 0), 0);

export const TRAIT_CATEGORIES = [
  ["endangered", "Endangered animal", "status", endangered],
  ["critically-endangered", "Critically endangered animal", "status", (c) => c.status(CR)],
  ["vulnerable", "Vulnerable animal", "status", (c) => c.status(VU)],
  ["endangered-mammal", "Endangered mammal", "status", (c) => inter(endangered(c), c.cat("mammal"))],
  ["endangered-bird", "Endangered bird", "status", (c) => inter(endangered(c), c.cat("bird"))],
  ["extinct", "Animal that went extinct in modern times", "status", (c) => c.status(EX)],

  // Mammals: EltonTraits (activity, diet, where it feeds, weight) and PanTHERIA (life history, range).
  ["nocturnal-mammal", "Nocturnal mammal", "mammal", elton(mam, (r) => r["Activity-Nocturnal"] === "1" && r["Activity-Diurnal"] === "0")],
  [
    "daytime-mammal",
    "Mammal active in the day",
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
  ["long-pregnancy-mammal", "Mammal pregnant over 9 months", "mammal", elton(pan, (r) => (num(r["9-1_GestationLen_d"]) ?? 0) >= 270)],
  ["far-north-mammal", "Mammal of the far north", "mammal", elton(pan, (r) => (num(r["26-2_GR_MaxLat_dd"]) ?? -99) > 60)],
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
    "Southern hemisphere mammal",
    "mammal",
    elton(pan, (r) => num(r["26-2_GR_MaxLat_dd"]) != null && num(r["26-2_GR_MaxLat_dd"]) < 0),
  ],

  // Birds: EltonTraits (night, diet, where it feeds, weight) and AVONET (habitat, niche, migration, shape, range).
  ["nocturnal-bird", "Nocturnal bird", "bird", elton(bird, (r) => r.Nocturnal === "1")],
  ["seed-eating-bird", "Seed-eating bird", "bird", elton(bird, (r) => r["Diet-5Cat"] === "PlantSeed")],
  ["fruit-nectar-bird", "Fruit- or nectar-eating bird", "bird", elton(bird, (r) => r["Diet-5Cat"] === "FruiNect")],
  ["meat-eating-bird", "Bird that eats fish or other animals", "bird", elton(bird, (r) => r["Diet-5Cat"] === "VertFishScav")],
  ["omnivorous-bird", "Omnivorous bird", "bird", elton(avo, (r) => r["Trophic.Niche"] === "Omnivore")],
  ["insect-eating-bird", "Insect-eating bird", "bird", elton(avo, (r) => r["Trophic.Niche"] === "Invertivore")],
  [
    "plant-eating-bird",
    "Plant-eating bird",
    "bird",
    elton(avo, (r) => r["Trophic.Niche"] === "Herbivore aquatic" || r["Trophic.Niche"] === "Herbivore terrestrial"),
  ],
  ["seabird", "Ocean-going seabird", "bird", elton(bird, (r) => r.PelagicSpecialist === "1")],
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
    "Bird found in a tiny range",
    "bird",
    // Penguins' ranges are only their nesting islands, though they roam whole oceans.
    (c) =>
      minus(
        where(avo(c), (r) => (num(r["Range.Size"]) ?? 0) > 0 && num(r["Range.Size"]) < 50_000),
        c.g("Sphenisciformes"),
      ),
  ],
];

// ── Names ─────────────────────────────────────────────────────────────
// Tested on the article title without notes like "(bird)", for animals with an English name (not a Latin title).
export const COLOUR =
  /\b(Red|Black|White|Blue|Green(?!land)|Golden|Gold|Grey|Gray|Yellow|Brown|Orange(?!utan)|Pink|Purple|Silver|Scarlet|Crimson|Rufous|Chestnut)/;
const PLACE =
  /\b(American|African|Asian|European|Indian|Chinese|Japanese|Australian|Mexican|Brazilian|Canadian|Siberian|Arctic|Madagascar|Malagasy|Philippine|Javan|Sumatran|Bornean|Egyptian|Arabian|Persian|Spanish|Italian|Greek|Iberian|Caspian|Tibetan|Andean|Amazon|Congo|Cuban|Jamaican|Hawaiian|Peruvian|Chilean|Patagonian|Argentine|Ethiopian|Somali|Senegal|Cape|Kenyan|Nile|Texas|Florida|California|Mongolian|Korean|Himalayan|Malayan|Malay|Indonesian|Bengal|Ceylon|Sri Lanka|New Zealand|Tasmanian|Guinea)\b/;
const BODY_PART =
  /\b(\w*-)?(tailed|headed|billed|throated|eyed|footed|legged|necked|bellied|backed|breasted|winged|nosed|eared|toothed|horned|crowned|capped|faced|chinned|lipped|beaked|finned)\b/i;
// "<Name>'s", but not the few where the owner is an animal, a body part or a myth (Lion's mane, Death's-head).
export const NAMED_AFTER_PERSON = /(?<!\b(?:Lion|Death|Devil|Dead man|Venus|Neptune))'s\b/;
// Words that start a word of the name, in any case, so compounds count too (Bighorn, Kingfisher, Swordfish, Dragonfly,
// Great hammerhead).
const SIZE = /\b(Giant|Great|Little|Lesser|Least|Pygmy|Pigmy|Dwarf|Big|Small|Large|Tiny)/i;
const DIRECTION = /\b(North|South|East|West)/i;
const ROYAL = /\b(King|Queen(?!sland)|Emperor|Empress|Prince|Princess|Royal|Regal|Monarch|Sultan|Pharaoh|Duke|Duchess)/i;
const MYTH =
  /\b(Dragon|Devil|Ghost|Vampire|Demon|Unicorn|Phoenix|Monster|Goblin|Hobgoblin|Wizard|Witch(?!etty)|Angel|Zombie|Mermaid|Siren|Troll|Fairy|Kraken|Basilisk|Satan|Griffon|Griffin|Harpy|Titan|Yeti|Sprite|Gorgon|Medusa|(Imp|Elf|Gnome|Ogre)\b)/i;
const TOOL =
  /\b(Sword|Hammer|Saw|Spear|Arrow|Axe|Knife|Dagger|Shield|Needle|Scissor|Spoon|Shovel|Fork|Comb|Drill|Chisel|Sickle|Scythe|Sabre|Saber|Hatchet|Whip|Club|Anvil|Trowel|Rake|Plough|Plow|Harpoon|Trident|Mace\b)/i;
// Where it lives, as a whole word ("Sea otter", "Snowy owl") or the start of a compound whose rest is an animal
// ("Seahorse", "Moorhen"; not "Seal" or "Woodpecker"). Not Arctic: that's a place.
const HABITATS =
  "sea ocean river lake pond stream brook mountain hill desert forest wood woodland jungle marsh swamp bog reef cave tree rock stone sand mud snow ice bush field meadow prairie savanna savannah steppe tundra reed shore beach coast island valley cliff glacier grass water moor heath dune canyon garden house barn farm".split(
    " ",
  );
const HABITAT_TAILS = new Set(
  "bird fish fly horse snake cat dog gull hen lark worm wolf lion slug snail star urchin cow louse mouse rat bug bee ant hopper".split(" "),
);
const habitatIn = (n, c) =>
  n.split(/[\s-]+/).some((word) => {
    const w = word.toLowerCase();
    return HABITATS.some(
      (h) =>
        w === h ||
        w === `${h}y` ||
        (w.startsWith(h) &&
          w.length - h.length >= 3 &&
          (HABITAT_TAILS.has(w.slice(h.length)) || c.animalWords.has(word.slice(h.length)[0].toUpperCase() + word.slice(h.length + 1)))),
    );
  });

// [id, title, test(name, c)]; c.animalWords is the one-word names of famous animals (100+ views a day).
export const NAME_CATEGORIES = [
  ["colour-name", "Name has a colour", (n) => COLOUR.test(n)],
  ["red-name", '"Red" in the name', (n) => /\bRed/.test(n)],
  ["black-name", '"Black" in the name', (n) => /\bBlack/.test(n)],
  ["white-name", '"White" in the name', (n) => /\bWhite/.test(n)],
  ["blue-name", '"Blue" in the name', (n) => /\bBlue/.test(n)],
  ["golden-name", '"Golden" in the name', (n) => /\bGolden\b/.test(n)],
  ["grey-name", '"Grey" in the name', (n) => /\b(Grey|Gray)/.test(n)],
  ["brown-name", '"Brown" in the name', (n) => /\bBrown/.test(n)],
  ["person-name", "Named after a person", (n) => NAMED_AFTER_PERSON.test(n)],
  ["one-word-name", "One-word name", (n) => !/[ -]/.test(n)],
  ["long-name", "Name of 3 or more words", (n) => n.split(/[ -]/).length >= 3],
  ["body-part-name", "Body part in the name", (n) => BODY_PART.test(n)],
  ["place-name", "Place in the name", (n) => PLACE.test(n)],
  ["short-name", "Name of 4 letters or fewer", (n) => /^[A-Za-z]{1,4}$/.test(n)],
  ["size-name", "Size word in the name", (n) => SIZE.test(n)],
  ["direction-name", "North, South, East or West in the name", (n) => DIRECTION.test(n)],
  ["common-name", '"Common" in the name', (n) => /\bCommon\b/.test(n)],
  ["habitat-name", "Habitat in the name", habitatIn],
  ["myth-name", "Monster or myth in the name", (n) => MYTH.test(n)],
  ["tool-name", "Weapon or tool in the name", (n) => TOOL.test(n)],
  ["royal-name", "Royalty in the name", (n) => ROYAL.test(n)],
  [
    "animal-in-name",
    "Name has another animal in it",
    (n, c) =>
      n.includes(" ") &&
      n
        .split(" ")
        .slice(0, -1)
        .some((w) => c.animalWords.has(w)),
  ],
  // Starts with a letter: every letter with enough animals (not Q, U, X or Z).
  ...[..."ABCDEFGHIJKLMNOPRSTVWY"].map((l) => [`starts-${l.toLowerCase()}`, `Starts with ${l}`, (n) => n.toUpperCase().startsWith(l)]),
];

// ── Places ────────────────────────────────────────────────────────────
// For each country, these kinds become categories when they pass the bar (40 known animals, 10 famous).
export const PLACE_BAR = { known: 40, famous: 10 };
// Each country gets "Animal of…", plus the first narrower kind that clears the bar, so one country never fills
// many rounds.
export const PLACE_KINDS = [["animal", "Animal of", (s) => s]];
// Any country whose endangered animals clear the bar gets a round of them too.
export const ENDANGERED_PLACE = ["endangered", "Endangered animal of", (s, c) => inter(s, endangered(c))];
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
export const NARROW_PLACE_KINDS = [
  ["mammal", "Mammal of", (s, c) => inter(s, c.cat("mammal"))],
  ["herp", "Reptile or amphibian of", (s, c) => inter(s, union(c.cat("reptile"), c.cat("amphibian")))],
  ["fish", "Fish of", (s, c) => inter(s, c.cat("fish"))],
  ["invertebrate", "Invertebrate of", (s, c) => inter(s, c.cat("no-backbone"))],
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
const colourIn = (c, id) => new Set([...c.cat(id)].filter((a) => c.isEnglish(a) && COLOUR.test(c.name(a))));
const saurus = (c) => new Set([...c.dino].filter((a) => c.name(a).endsWith("saurus")));
export const COMBOS = [
  ["endangered-primate", "Endangered primate", (c) => inter(c.cat("primate"), endangered(c))],
  ["endangered-reptile", "Endangered reptile", (c) => inter(c.cat("reptile"), endangered(c))],
  ["endangered-shark-ray", "Endangered shark or ray", (c) => inter(union(c.cat("shark"), c.cat("ray")), endangered(c))],
  ["extinct-mammal", "Mammal that went extinct in modern times", (c) => inter(c.cat("mammal"), c.status(EX))],
  ["mammal-of-africa", "Mammal of Africa", (c) => inter(c.continent("Africa"), c.cat("mammal"))],
  ["mammal-of-south-america", "Mammal of South America", (c) => inter(c.continent("South America"), c.cat("mammal"))],
  ["mammal-of-north-america", "Mammal of North America", (c) => inter(c.continent("North America"), c.cat("mammal"))],
  ["bird-of-africa", "Bird of Africa", (c) => inter(c.continent("Africa"), c.cat("bird"))],
  ["bird-of-prey-of-africa", "Bird of prey of Africa", (c) => inter(c.continent("Africa"), c.cat("bird-of-prey"))],
  ["carnivore-of-asia", "Carnivore of Asia", (c) => inter(c.continent("Asia"), c.cat("carnivore"))],
  ["snake-of-asia", "Snake of Asia", (c) => inter(c.continent("Asia"), c.cat("snake"))],
  ["reptile-of-australia", "Reptile of Australia", (c) => inter(c.place("AU"), c.cat("reptile"))],
  ["insect-of-north-america", "Insect of North America", (c) => inter(c.continent("North America"), c.cat("insect"))],
  ["rodent-of-north-america", "Rodent of North America", (c) => inter(c.continent("North America"), c.cat("rodent"))],
  ["bird-colour-name", "Bird with a colour in its name", (c) => colourIn(c, "bird")],
  ["mammal-colour-name", "Mammal with a colour in its name", (c) => colourIn(c, "mammal")],
  [
    "mammal-person-name",
    "Mammal named after a person",
    (c) => new Set([...c.cat("mammal")].filter((a) => c.isEnglish(a) && NAMED_AFTER_PERSON.test(c.name(a)))),
  ],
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
  colour: ["colour-name", "bird-colour-name", "mammal-colour-name"],
  endangered: ["endangered", "critically-endangered", "endangered-mammal", "endangered-bird"],
};

// Countries with place rounds: ones whose wildlife people can picture, so a round is never a shrug.
export const PLACES = new Set(
  `US CA MX CU CR PA BZ CO EC PE BR VE BO AR CL GL IS GB IE FR ES PT IT DE NL NO SE FI DK CH AT PL GR HR RO TR RU ZA KE TZ UG RW BW NA ZM ZW MG EG MA ET CD CM GA IN CN JP KR TW TH VN MY ID PH LK NP MN IL SA BD MM KH KZ AU NZ PG FJ AQ`.split(
    " ",
  ),
);

// Breeds have their own tiers, by rank within each list (dog, horse and cat breeds are read very differently): the
// share of each list in Common, Uncommon, Rare and Ultra rare, the rest Wildcard.
export const BREED_TIER_SHARES = [0.05, 0.15, 0.3, 0.3];
