// The rules of the name categories ("Black" in the name, Starts with B), shared by the build, which picks each one's
// animals, and the game, which checks the name the player typed: "panda" isn't a Size word answer, though the giant
// panda is, and "grey wolf" is a Grey one, though the card says Wolf. Names are normalized (lowercase, letters and
// digits, one space between words: see normalizeName). Named after a person isn't here: it needs the "'s".
// `words` is the one-word names of famous animals (100+ views a day), for Animal in the name and Habitat in the name.

export type NameTest = (name: string, words: ReadonlySet<string>) => boolean;

const COLOR =
  /\b(red|black|white|blue|green(?!land)|golden|gold|grey|gray|yellow|brown|orange(?!utan)|pink|purple|silver|scarlet|crimson|rufous|chestnut|rainbow)/;
// Countries, regions, islands, seas, rivers and deserts, and the adjectives people say for them.
const PLACE_WORDS = `
africa african america american asia asian europe european eurasian australia australian australasian arctic antarctic
atlantic pacific caribbean mediterranean baltic caspian
china chinese india indian japan japanese egypt egyptian brazil brazilian peru peruvian chile chilean cuba cuban
mexico mexican canada canadian alaska alaskan siberia siberian madagascar malagasy mauritius seychelles socotra zanzibar
philippine javan java sumatran sumatra bornean borneo bali celebes sulawesi timor papuan formosan taiwanese okinawa ryukyu
hokkaido korean mongolian tibetan himalayan kashmir nepal nepalese bhutanese assam assamese bengal ceylon malabar nilgiri
andaman nicobar malayan malay indonesian burmese thai vietnamese cambodian indochinese siamese persian arabian afghan
pakistani iranian iraqi syrian israeli turkish caucasian cyprus crete sicilian sardinian corsican balearic azores madeira
spanish italian greek iberian portuguese french german dutch belgian swiss irish scottish welsh english british
norwegian swedish finnish danish icelandic greenland russian polish hungarian dalmatian pomeranian yorkshire shetland
jersey guernsey angora maltese manx pekingese
egyptian nubian abyssinian ethiopian somali kenyan sudanese moroccan algerian tunisian libyan barbary sahara saharan
kalahari namib namibian namaqua karoo damara natal transvaal cape congo senegal gambian guinea cameroon gabon angolan
mozambique malawi zimbabwe botswana tanzanian ugandan rwandan zambian nigerian ghanaian nile
amur ussuri baikal gobi bactrian
amazon amazonian orinoco andean patagonian argentine bolivian colombian venezuelan ecuadorian guianan panamanian
honduran galapagos hispaniolan jamaican bahama bahamas bermuda
texas florida california louisiana kentucky indiana virginia carolina arizona nevada utah oregon montana idaho colorado
mississippi missouri ozark appalachian mojave sonoran gila kodiak labrador newfoundland chihuahua yucatan hawaiian
tasmanian new zealand komodo fijian samoan sri lanka
`
  .trim()
  .split(/\s+/)
  .join("|")
  .replace("new|zealand", "new zealand")
  .replace("sri|lanka", "sri lanka");
const PLACE = new RegExp(`\\b(${PLACE_WORDS})\\b`);
// "Red-tailed", or a compound ending in a body part ("Hammerhead", "Bighorn", "Cottontail"; not "Bear", nor words that
// only end in the letters: "Burrowing", "Glowing", "Hawthorn", "Plymouth").
const BODY_PART =
  /\b(tailed|headed|billed|throated|eyed|footed|legged|necked|bellied|backed|breasted|winged|nosed|eared|toothed|horned|crowned|capped|faced|chinned|lipped|beaked|finned)\b|\b(?!hawthorn\b|plymouth\b)[a-z]{3,}(horn|head|tail|bill|neck|back|beak|tooth|nose|foot|(?<!o)wing|throat|belly|mouth|eye)\b/;
// Words that start a word of the name, so compounds count too (Bighorn, Kingfisher, Swordfish, Dragonfly).
const SIZE = /\b(giant|great|little|lesser|least|pygmy|pigmy|dwarf|big|small|large|tiny|colossal|medium|midget|miniature|mini\b)/;
const DIRECTION = /\b(north|south|east|west)/;
const ROYAL = /\b(king|queen(?!sland)|emperor|empress|prince|princess|royal|regal|monarch|sultan|pharaoh|duke|duchess)/;
const MYTH =
  /\b(dragon|devil|ghost|vampire|demon|unicorn|phoenix|monster|goblin|hobgoblin|wizard|witch(?!etty)|angel|zombie|mermaid|siren|troll|fairy|kraken|basilisk|satan|griffon|griffin|harpy|titan|yeti|sprite|gorgon|medusa|(imp|elf|gnome|ogre)\b)/;
const TOOL =
  /\b(sword|hammer|saw|spear|arrow|axe|knife|dagger|shield|needle|scissor|spoon|shovel|fork|comb|drill|chisel|sickle|scythe|sabre|saber|hatchet|whip|club|anvil|trowel|rake|plough|plow|harpoon|trident|mace\b)/;
// Where it lives, as a whole word ("Sea otter", "Snowy owl") or the start of a compound whose rest is an animal
// ("Seahorse", "Moorhen"; not "Seal" or "Woodpecker"). Not Arctic: that's a place.
const HABITATS =
  "sea ocean river lake pond stream brook mountain hill desert forest wood woodland jungle marsh swamp bog reef cave tree rock stone sand mud snow ice bush field meadow prairie savanna savannah steppe tundra reed shore beach coast island valley cliff glacier grass water moor heath dune canyon garden house barn farm".split(
    " ",
  );
const HABITAT_TAILS = new Set(
  "bird fish fly horse snake cat dog gull hen lark worm wolf lion slug snail star urchin cow louse mouse rat bug bee ant hopper".split(" "),
);
const habitatIn: NameTest = (n, words) =>
  n
    .split(" ")
    .some((w) =>
      HABITATS.some(
        (h) =>
          w === h ||
          w === `${h}y` ||
          (w.startsWith(h) && w.length - h.length >= 3 && (HABITAT_TAILS.has(w.slice(h.length)) || words.has(w.slice(h.length)))),
      ),
    );
// A scientific name's ending after the animal it's named for, which is that animal's own group, not another animal
// (Alligatoridae, Tapirus, Dinosauromorpha).
const TAXON_ENDING = /^(?:idae|inae|oidea|iformes|iaformes|omorpha|romorpha|morpha|us|ia|ida|ops)$/;
// Another animal of 3+ letters anywhere in the name, even inside a word ("Pigeon", "Giant panda", "Rattlesnake"), but
// not at the very end, which is what the animal is (Grey wolf, Starfish).
const animalIn: NameTest = (n, words) => {
  for (let i = 0; i < n.length; i++) {
    if (n[i] === " ") continue;
    const end = n.indexOf(" ", i) < 0 ? n.length : n.indexOf(" ", i);
    for (let j = i + 3; j <= end; j++) {
      if (j === n.length || !words.has(n.slice(i, j))) continue;
      if (i === 0 || n[i - 1] === " ") if (TAXON_ENDING.test(n.slice(j, end))) continue;
      return true;
    }
  }
  return false;
};

/** [id, title, test], in the order the build lists them. */
export const NAME_RULES: [id: string, title: string, test: NameTest][] = [
  // (The color ids keep their old spelling: saved games and Daily hands name categories by id.)
  ["colour-name", "Color in the name", (n) => COLOR.test(n)],
  ["red-name", '"Red" in the name', (n) => /\bred/.test(n)],
  ["black-name", '"Black" in the name', (n) => /\bblack/.test(n)],
  ["white-name", '"White" in the name', (n) => /\bwhite/.test(n)],
  ["blue-name", '"Blue" in the name', (n) => /\bblue/.test(n)],
  ["golden-name", '"Golden" in the name', (n) => /\bgolden\b/.test(n)],
  ["grey-name", '"Grey" in the name', (n) => /\b(grey|gray)/.test(n)],
  ["brown-name", '"Brown" in the name', (n) => /\bbrown/.test(n)],
  ["one-word-name", "One-word name", (n) => !n.includes(" ")],
  ["long-name", "Name with 3 or more words", (n) => n.split(" ").length >= 3],
  ["body-part-name", "Body part in the name", (n) => BODY_PART.test(n)],
  ["place-name", "Place in the name", (n) => PLACE.test(n)],
  ["short-name", "Name with 4 letters or fewer", (n) => /^[a-z]{1,4}$/.test(n)],
  ["size-name", "Size word in the name", (n) => SIZE.test(n)],
  ["direction-name", "North, South, East or West in the name", (n) => DIRECTION.test(n)],
  ["common-name", '"Common" in the name', (n) => /\bcommon\b/.test(n)],
  ["habitat-name", "Habitat in the name", habitatIn],
  ["myth-name", "Monster or myth in the name", (n) => MYTH.test(n)],
  ["tool-name", "Weapon or tool in the name", (n) => TOOL.test(n)],
  ["royal-name", "Royalty in the name", (n) => ROYAL.test(n)],
  ["animal-in-name", "Another animal in the name", animalIn],
  // Starts with a letter: every letter with enough animals (not Q, U, X or Z).
  ...[..."abcdefghijklmnoprstvwy"].map((l): [string, string, NameTest] => [
    `starts-${l}`,
    `Starts with ${l.toUpperCase()}`,
    (n) => n.startsWith(l),
  ]),
];

/** Combos whose rule is a name rule too. */
const COMBO_RULES: Record<string, NameTest> = {
  "bird-colour-name": (n) => COLOR.test(n),
  "mammal-colour-name": (n) => COLOR.test(n),
};

const byId = new Map<string, NameTest>([
  ...NAME_RULES.map(([id, , test]): [string, NameTest] => [id, test]),
  ...Object.entries(COMBO_RULES),
]);

/** The name test a category holds a typed name to, if it's about names. */
export const nameTest = (categoryId: string): NameTest | undefined => byId.get(categoryId);
