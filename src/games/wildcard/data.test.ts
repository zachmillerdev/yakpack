// Checks on the real animal list (data/animals.json and categories.json, built by scripts/wildcard/build.mjs): guesses
// count the ways people type them (names, nicknames, plurals, Latin names, small typos), and the ones that mustn't
// don't. Rerun after every rebuild. The rules are in docs/wildcard-matching.md.
import { describe, expect, it } from "vitest";
import file from "./data/animals.json";
import { parseAnimals, type AnimalsFile } from "./animals";
import { CATEGORIES, SLOTS, familyOf, getCategory, roomCategories, slotOf, promptOf } from "./categories";
import { TIERS } from "./settings";

const animals = parseAnimals(file as unknown as AnimalsFile);

/** [category, guess, the animal it counts as, or null if it mustn't count] */
const CASES: [string, string, string | null][] = [
  ["bird-of-prey", "bald eagle", "Bald eagle"],
  ["bird-of-prey", "Bald-Eagles", "Bald eagle"],
  ["bird-of-prey", "haliaeetus leucocephalus", "Bald eagle"],
  ["bird-of-prey", "eagle", "Eagle"],
  ["bird-of-prey", "peregrin falcon", "Peregrine falcon"],
  ["bird-of-prey", "secretry bird", "Secretarybird"],
  ["bird-of-prey", "owl", "Owl"],
  ["bird-of-prey", "bird", null],
  ["bird-of-prey", "raptor", null],
  ["bird-of-prey", "ostrich", null],
  ["bird-of-prey", "griffin", null],
  ["bird-of-prey", "egal", null],
  ["animal-of-au", "roo", "Kangaroo"],
  ["animal-of-au", "kangaroos", "Kangaroo"],
  ["animal-of-au", "platypus", "Platypus"],
  ["animal-of-au", "dingo", "Dingo"],
  ["animal-of-au", "thylacine", "Thylacine"],
  ["animal-of-au", "tasmanian tiger", "Thylacine"],
  ["animal-of-au", "koala bear", "Koala"],
  ["animal-of-au", "kiwi", null],
  ["animal-of-au", "drop bear", null],
  // Name rules go by the name typed: "panda" isn't a Size word answer, though the Giant panda is, and "grey wolf" is a
  // Grey one (shown as typed), though the card says Wolf. Latin names are never names here.
  ["short-name", "emu", "Emu"],
  ["short-name", "wolves", "Wolf"],
  ["short-name", "hippo", null],
  ["size-name", "bighorn sheep", "Bighorn sheep"],
  ["size-name", "asian giant hornet", "Asian giant hornet"],
  ["size-name", "panda", null],
  ["size-name", "red panda", null],
  ["direction-name", "northern cardinal", "Northern cardinal"],
  ["direction-name", "cardinal", null],
  ["short-name", "cow", "Cow"],
  ["grey-name", "grey wolf", "Grey wolf"],
  ["grey-name", "wolf", null],
  ["black-name", "black widow", "Black widow"],
  ["long-name", "lion", null],
  ["starts-a", "alligator", "Alligator"],
  ["starts-h", "homo erectus", null],
  ["one-word-name", "platypus", "Platypus"],
  ["animal-in-name", "catfish", "Catfish"],
  ["animal-in-name", "horseshoe crab", "Horseshoe crab"],
  ["animal-in-name", "anteater", "Anteater"],
  ["animal-in-name", "pigeon", "Pigeon"],
  ["animal-in-name", "giant panda", "Giant panda"],
  ["animal-in-name", "grey wolf", null],
  ["animal-in-name", "starfish", null],
  ["animal-in-name", "alligatoridae", null],
  ["body-part-name", "hammerhead shark", "Hammerhead shark"],
  ["size-name", "colossal squid", "Colossal squid"],
  ["size-name", "medium ground finch", "Medium ground finch"],
  ["size-name", "minivet", null],
  ["body-part-name", "cedar waxwing", "Cedar waxwing"],
  ["body-part-name", "burrowing owl", null],
  ["body-part-name", "hawthorn shield bug", null],
  ["place-name", "komodo dragon", "Komodo dragon"],
  ["person-name", "steller's sea lion", "Steller sea lion"],
  ["person-name", "lion's mane jellyfish", null],
  ["mammal-colour-name", "black bear", "American black bear"],
  ["direction-name", "blue jay", null],
  ["common-name", "common raven", "Common raven"],
  ["common-name", "raven", null],
  ["habitat-name", "sea otter", "Sea otter"],
  ["habitat-name", "seahorse", "Seahorse"],
  ["habitat-name", "snowy owl", "Snowy owl"],
  ["habitat-name", "seal", null],
  ["habitat-name", "woodpecker", null],
  ["myth-name", "komodo dragon", "Komodo dragon"],
  ["myth-name", "tasmanian devil", "Tasmanian devil"],
  ["myth-name", "impala", null],
  ["tool-name", "swordfish", "Swordfish"],
  ["tool-name", "great hammerhead", "Great hammerhead"],
  ["tool-name", "pickerel", null],
  ["royal-name", "kingfisher", "Kingfisher"],
  ["royal-name", "emperor penguin", "Emperor penguin"],
  ["royal-name", "queensland lungfish", null],
  ["mammal", "hippo", "Hippopotamus"],
  ["mammal", "hipo", null],
  ["mammal", "elk", "Elk"],
  ["mammal", "moose", "Moose"],
  ["mammal", "bengal tiger", "Tiger"],
  ["mammal", "golden retriever", "Dog"],
  ["mammal", "human", "Human"],
  ["mammal", "person", null],
  ["mammal", "mammal", null],
  ["mammal", "unicorn", null],
  ["mammal", "coyote meat", null],
  ["mammal", "puppy", null],
  ["mammal", "bunny", "Rabbit"],
  ["mammal", "rat", "Rat"],
  ["mammal", "hore", null],
  ["mammal", "lion", "Lion"],
  ["mammal", "wolves", "Wolf"],
  ["bird", "bat", null],
  ["bird", "crane", "Crane"],
  ["bird", "geese", "Goose"],
  ["dog-breed", "golden retriever", "Golden Retriever"],
  ["fish", "Octopus", null],
  ["prehistoric", "t rex", "Tyrannosaurus"],
  ["shark", "megalodon", null],
  // Places come from real sightings: nothing everywhere (a bad GBIF lookup once put Vampire bat in Mongolia), and
  // group words from their own kind only (flying foxes are bats, so they don't make Fox an animal of the Philippines).
  ["mammal-of-ke", "vampire bat", null],
  ["mammal-of-br", "vampire bat", "Vampire bat"],
  ["animal-of-aq", "coelophysis", null],
  ["mammal-of-at", "armadillo", null],
  ["mammal-of-ph", "fox", null],
  ["invertebrate-of-aq", "butterfly", null],
  ["animal-of-cu", "albatross", null],
  ["endangered-of-us", "black rhino", null],
  // Seabird maps that reach inland, Bouvet Island filed as Norway, zoo tigers, and people.
  ["animal-of-zw", "albatross", null],
  ["animal-of-bo", "albatross", null],
  ["animal-of-et", "brown booby", null],
  ["animal-of-no", "penguin", null],
  ["animal-of-za", "african penguin", "African penguin"],
  ["mammal-of-de", "tiger", null],
  ["mammal-of-de", "primate", null],
  ["mammal-of-co", "human", null],
  ["mammal-of-in", "lion", "Lion"],
  // A word for more than one animal counts as the one that fits, but a species doesn't take its look-alikes' places.
  ["mammal-of-ke", "buffalo", "African buffalo"],
  ["mammal-of-ke", "buffaloes", "African buffalo"],
  ["mammal-of-us", "buffalo", "American bison"],
  ["mammal-of-ke", "american bison", null],
  ["mammal-of-jp", "black bear", "Asian black bear"],
  ["mammal-of-jp", "american black bear", null],
  ["mammal-of-se", "elk", "Moose"],
  ["animal-of-us", "robin", "American robin"],
  ["animal-of-gb", "robin", "European robin"],
  ["mammal-of-br", "raccoon", "Crab-eating raccoon"],
  // Group words and wild ancestors have places too.
  ["mammal-of-cr", "sloth", "Sloth"],
  ["mammal-of-mg", "lemur", "Lemur"],
  ["mammal-of-ke", "zebra", "Zebra"],
  ["mammal-of-gb", "hedgehog", "Hedgehog"],
  ["mammal-of-ca", "wolf", "Wolf"],
  // "T. rex" is the genus's name, which ends in "-saurus": where that doesn't fit, it's the species.
  ["dino-not-saurus", "T. rex", "Tyrannosaurus rex"],
  ["dino-not-saurus", "trex", "Tyrannosaurus rex"],
  ["dino-saurus", "t rex", "Tyrannosaurus"],
  ["mammal-of-ca", "cougar", "Cougar"],
  ["mammal-of-ca", "wolverine", "Wolverine"],
  ["mammal-of-ca", "fisher", "Fisher"],
  ["mammal-of-ca", "swift fox", "Swift fox"],
  ["mammal-of-ca", "hooded seal", "Hooded seal"],
  ["mammal-of-ca", "long-tailed weasel", "Long-tailed weasel"],
  ["mammal-of-ca", "northern fur seal", "Northern fur seal"],
  ["mammal-of-ca", "least weasel", "Least weasel"],
  ["mammal-of-ca", "thirteen-lined ground squirrel", "Thirteen-lined ground squirrel"],
  ["mammal-of-pe", "llama", "Llama"],
  ["animal-of-au", "snake", "Snake"],
  ["animal-of-aq", "seal", "Pinniped"],
  // Famous animals with few sightings in a place, and families that take their species' places.
  ["animal-of-gl", "narwhal", "Narwhal"],
  ["animal-of-eg", "nile crocodile", "Nile crocodile"],
  ["animal-of-jp", "tanuki", "Japanese raccoon dog"],
  ["animal-of-kz", "bactrian camel", "Bactrian camel"],
  ["animal-of-kz", "camel", "Camel"],
  ["animal-of-kz", "marmot", "Marmot"],
  ["animal-of-kz", "bobak marmot", "Bobak marmot"],
  ["animal-of-kz", "grey marmot", "Gray marmot"],
  ["animal-of-kz", "lynx", "Lynx"],
  ["animal-of-kz", "caspian seal", "Caspian seal"],
  ["animal-of-kz", "corsac fox", "Corsac fox"],
  ["mammal-of-kz", "argali", "Argali"],
  ["animal-of-kz", "alpine marmot", null],
  ["animal-of-kz", "canada lynx", null],
  ["animal-of-kz", "dromedary", null],
  // Hunters' game birds as well as the chicken-like ones, but not every water or ground bird.
  ["game-bird", "pheasant", "Pheasant"],
  ["game-bird", "quail", "Quail"],
  ["game-bird", "duck", "Duck"],
  ["game-bird", "mallard", "Mallard"],
  ["game-bird", "goose", "Goose"],
  ["game-bird", "woodcock", "Woodcock"],
  ["game-bird", "snipe", "Snipe"],
  ["game-bird", "common snipe", "Common snipe"],
  ["game-bird", "wood pigeon", "Common wood pigeon"],
  ["game-bird", "mourning dove", "Mourning dove"],
  ["game-bird", "gamebird", null],
  ["game-bird", "gull", null],
  ["game-bird", "heron", null],
  ["game-bird", "ostrich", null],
  ["game-bird", "dodo", null],
  ["animal-of-nz", "snipe", "Snipe"],
  ["daytime-mammal", "elephant", "Elephant"],
  ["daytime-mammal", "african elephant", "African elephant"],
  ["daytime-mammal", "asian elephant", "Asian elephant"],
  ["daytime-mammal", "warthog", "Warthog"],
  ["daytime-mammal", "common warthog", "Common warthog"],
  ["daytime-mammal", "pika", "Pika"],
  ["daytime-mammal", "american pika", "American pika"],
  ["daytime-mammal", "tree shrew", "Treeshrew"],
  ["animal-of-zw", "leopard", "Leopard"],
  ["animal-of-zw", "cheetah", "Cheetah"],
  ["animal-of-zw", "hyena", "Hyena"],
  ["animal-of-zw", "buffalo", "African buffalo"],
  ["animal-of-zw", "impala", "Impala"],
  ["animal-of-zw", "pangolin", "Pangolin"],
  ["animal-of-zw", "black mamba", "Black mamba"],
  ["animal-of-zw", "kudu", "Greater kudu"],
  ["animal-of-zw", "bushbuck", "Cape bushbuck"],
  ["animal-of-eg", "scarab", "Sacred scarab"],
  ["insect-of-north-america", "cicada", "Cicada"],
  ["mammal-of-us", "possum", "Virginia opossum"],
  // Group words join their own group, and genera and families take their species' traits.
  ["salmon-trout", "salmon", "Salmon"],
  ["tuna-mackerel", "mackerel", "Mackerel"],
  ["crustacean", "shrimp", "Shrimp"],
  ["mollusc", "slug", "Slug"],
  ["bat", "flying fox", "Flying fox"],
  ["songbird", "finch", "Finch"],
  ["songbird", "swallow", "Swallow"],
  ["songbird", "tyrant flycatcher", null],
  ["shorebird-gull", "plover", "Plover"],
  ["endangered-primate", "gorilla", "Gorilla"],
  ["insect-eating-bird", "swift", "Swift"],
  ["diving-bird", "grebe", "Grebe"],
  ["fruit-eating-mammal", "fruit bat", "Fruit bat"],
  ["tree-mammal", "tree kangaroo", "Tree-kangaroo"],
  ["prehistoric-sea", "mosasaurus", "Mosasaurus"],
  ["prehistoric-sea", "trilobite", "Trilobite"],
  ["meat-eating-bird", "haast's eagle", null],
  ["extinct", "gould's mouse", null],
  // Names that mean a particular animal.
  ["animal-of-au", "funnel-web spider", "Australian funnel-web spider"],
  ["ant-bee-wasp", "yellowjacket", "Yellowjacket"],
  ["parrot", "conure", "Conure"],
  ["spider", "daddy long legs", "Cellar spider"],
  ["snake", "sea snake", "Sea snake"],
  ["no-backbone", "tapeworm", "Tapeworm"],
  // A Latin group isn't an answer for a place, only in its own group.
  ["mammal-of-ke", "felidae", null],
  ["cat-family", "felidae", null],
  ["reptile", "snake", "Snake"],
  ["no-backbone", "snake", null],
  ["no-backbone", "starfish", "Starfish"],
  ["no-backbone", "centipede", "Centipede"],
  ["fish", "lungfish", "Lungfish"],
  ["fish", "starfish", null],
  ["insect-eating-mammal", "aardvark", "Aardvark"],
  ["insect-eating-mammal", "fin whale", null],
  ["tiny-range-bird", "king penguin", null],
  ["colour-name", "greenland shark", null],
  ["colour-name", "rainbow trout", "Rainbow trout"],
  ["mammal-of-ie", "dog", "Dog"],
  ["animal-of-ie", "cats", "Cat"],
  ["animal-of-au", "chicken", "Chicken"],
  ["endangered-of-us", "dog", null],
  ["fish-of-eg", "dog", null],
  ["golden-name", "goldfish", null],
  ["city-farm-bird", "pigeon", "Pigeon"],
  ["mammal", "elefant", "Elephant"],
  // Groups take the status or trait most of their species have.
  ["critically-endangered", "gorilla", "Gorilla"],
  ["critically-endangered", "orangutan", "Orangutan"],
  ["endangered", "elephant", "Elephant"],
  ["vulnerable", "bear", null],
  // Endangered is any threatened status: Vulnerable ones count, Near threatened ones don't.
  ["endangered", "giant panda", "Giant panda"],
  ["endangered", "cheetah", "Cheetah"],
  // Threatened, though Wikidata has no status for them.
  ["endangered-shark-ray", "manta ray", "Manta ray"],
  ["endangered-shark-ray", "reef manta ray", "Reef manta ray"],
  ["endangered-shark-ray", "angel shark", "Angelshark"],
  ["fruit-nectar-bird", "oriole", "Oriole"],
  ["fruit-nectar-bird", "baltimore oriole", "Baltimore oriole"],
  ["endangered-of-za", "white rhino", null],
  ["mammal-under-100g", "shrew", "Shrew"],
  ["insect-eating-mammal", "shrew", "Shrew"],
  ["insect-eating-mammal", "mole", "Mole"],
  ["seabird", "seagull", "Gull"],
  // Worms count; words for every invertebrate don't.
  ["no-backbone", "worm", "Earthworm"],
  ["no-backbone", "invertebrate", null],
  ["person-name", "lions mane jellyfish", null],
  ["person-name", "darwins finch", "Darwin's finches"],
  // The bird, not the toy kite or the plant bluebonnet.
  ["bird-of-prey", "kite", "Kite"],
  ["parrot", "bluebonnet", "Bluebonnet"],
  // Cards show English names for Latin titles.
  ["beetle", "ladybug", "Ladybug"],
  ["spider", "black widow", "Black widow"],
  ["snake", "cottonmouth", "Cottonmouth"],
  ["frog", "red eyed tree frog", "Red-eyed tree frog"],
  // Famous animals of places with few sightings there.
  ["animal-of-th", "tiger", "Tiger"],
  ["animal-of-et", "lion", "Lion"],
  ["animal-of-np", "snow leopard", "Snow leopard"],
  ["animal-of-ve", "capybara", "Capybara"],
  ["animal-of-ph", "whale shark", "Whale shark"],
  ["animal-of-mn", "przewalskis horse", "Przewalski's horse"],
  // English names that are also some other animal's Latin name.
  ["starts-a", "armadillo", "Armadillo"],
  ["starts-t", "tilapia", "Tilapia"],
  // A status takes only groups with most of their species rated.
  ["endangered", "moth", null],
  ["person-name", "monkey", null],
  // Groups and famous animals GBIF has few or no sightings for.
  ["animal-of-ec", "galapagos tortoise", "Galápagos tortoise"],
  ["animal-of-au", "baleen whale", "Baleen whale"],
  ["animal-of-gb", "woodlouse", "Woodlouse"],
  ["animal-of-aq", "colossal squid", "Colossal squid"],
  ["animal-of-br", "goliath birdeater", "Goliath birdeater"],
  ["animal-of-ke", "tsetse fly", "Tsetse fly"],
  ["animal-of-us", "silverfish", "Silverfish"],
  ["animal-of-fr", "amniote", null],
  ["critically-endangered", "amur leopard", "Amur leopard"],
  // A name with a place in it counts, even when the card's own name is another ("Siberian tiger").
  ["place-name", "amur tiger", "Amur tiger"],
  ["place-name", "atlantic puffin", "Atlantic puffin"],
  ["place-name", "kodiak bear", "Kodiak bear"],
  ["place-name", "tiger", null],
  ["fish", "hagfish", "Hagfish"],
  ["fish", "lamprey", "Lamprey"],
  ["pigeon-dove", "dodo", "Dodo"],
  ["fruit-nectar-bird", "honeyeater", "Honeyeater"],
  ["beetle", "glow worm", "Glow-worm"],
  ["snake", "asp", "Asp viper"],
  ["fish", "asp", "Asp"],
  ["monkey", "howler", "Howler monkey"],
  ["fish", "unicornfish", "Unicornfish"],
  ["beetle", "longhorn", "Longhorn beetle"],
  ["place-name", "siamese fighting fish", "Siamese fighting fish"],
  // A Latin card shows the English name typed.
  ["fish", "stonefish", "Stonefish"],
  ["songbird", "weaver", "Weaver"],
  ["crustacean", "true crab", "True crab"],
  // Birds the 2019 range maps miss, by new names or as groups.
  ["animal-of-de", "eurasian goshawk", "Eurasian goshawk"],
  ["animal-of-us", "double crested cormorant", "Double-crested cormorant"],
  ["animal-of-gb", "plover", "Plover"],
  ["animal-of-us", "tern", "Tern"],
  ["animal-of-ec", "darwins finch", "Darwin's finches"],
  ["bird-of-africa", "weaver", "Weaver"],
  ["animal-of-ca", "duck", "Duck"],
  ["animal-of-gb", "goose", "Goose"],
  // Breeds by the plain word, and dogs Wikidata files outside "dog breed".
  ["dog-breed", "havanese", "Havanese dog"],
  ["dog-breed", "dalmatian", "Dalmatian dog"],
  ["bird", "dalmatian", "Dalmatian pelican"],
  ["cat-breed", "abyssinian", "Abyssinian cat"],
  ["horse-breed", "friesian", "Friesian horse"],
  ["dog-breed", "springer spaniel", "English Springer Spaniel"],
  ["horse-breed", "miniature horse", "American Miniature Horse"],
  ["dog-breed", "pomeranian", "Pomeranian dog"],
  ["dog-breed", "labradoodle", "Labradoodle"],
  ["dog-breed", "cockapoo", "Cockapoo"],
  // Seabirds roam whole oceans, though their maps show only nesting islands.
  ["tiny-range-bird", "wilsons storm petrel", null],
  ["tiny-range-bird", "great frigatebird", null],
  // A word for an animal no taxon is named, and not a typo of one that is ("sun beetle").
  ["insect-of-north-america", "dung beetle", "Dung beetle"],
  ["insect", "dung beetle", "Dung beetle"],
  // Every monkey and ape eats fruit, though the diet data puts many under half fruit. Not people.
  ["fruit-eating-mammal", "capuchin", "Capuchin monkey"],
  ["fruit-eating-mammal", "mandrill", "Mandrill"],
  ["fruit-eating-mammal", "marmoset", "Marmoset"],
  ["fruit-eating-mammal", "japanese macaque", "Japanese macaque"],
  ["fruit-eating-mammal", "human", null],
  // A group added by hand brings its species: every zebra is active by day, every kookaburra eats animals.
  ["daytime-mammal", "plains zebra", "Plains zebra"],
  ["daytime-mammal", "masai giraffe", "Masai giraffe"],
  ["meat-eating-bird", "laughing kookaburra", "Laughing kookaburra"],
  ["meat-eating-bird", "barn owl", "Barn owl"],
  ["fruit-nectar-bird", "rainbow lorikeet", "Rainbow lorikeet"],
  ["nocturnal-mammal", "honey badger", "Honey badger"],
  ["seabird", "arctic tern", "Arctic tern"],
  // ...but only its own kind (a flying fox is a bat), and not where the group is mixed (most bats eat insects).
  ["meat-eating-mammal", "flying fox", null],
  ["insect-eating-mammal", "egyptian fruit bat", null],
  ["fruit-eating-mammal", "little brown bat", null],
  // Range maps that wrap round the world from Fiji's 180° line don't put its birds in Africa or South America.
  ["animal-of-fj", "silktail", "Silktail"],
  ["animal-of-au", "silvereye", "Silvereye"],
  ["animal-of-bo", "silvereye", null],
  ["bird-of-africa", "lorikeet", null],
  ["bird-of-africa", "silvereye", null],
];

describe("guesses", () => {
  it("counts the ways people type an animal, and not what doesn't fit", () => {
    for (const row of CASES) {
      const [category, guess, want] = row;
      const g = animals.judge(guess, category);
      expect(g.result === "counted" ? g.animal.name : null, JSON.stringify(row)).toBe(want);
    }
  });

  it("scores a vague word no higher than its own animal", () => {
    const points = (guess: string, category: string) => {
      const g = animals.judge(guess, category);
      return g.result === "counted" ? g.points : 0;
    };
    expect(points("robin", "animal-of-au")).toBe(points("robin", "animal-of-gb"));
    expect(points("pink robin", "animal-of-au")).toBeGreaterThan(points("robin", "animal-of-au"));
  });

  it("leaves Latin group names out of the top answers", () => {
    const names = animals.topIn("cat-family", 25).map((a) => a.name);
    expect(names).toContain("Lion");
    expect(names).not.toContain("Felidae");
  });

  it("leaves Latin names, repeats and group words out of the top answers", () => {
    const top = (id: string) => animals.topIn(id, 25).map((a) => a.name);
    expect(top("cat-family")).not.toContain("Panthera");
    expect(top("ape")).toContain("Human");
    expect(top("ape")).not.toContain("Homo sapiens");
    expect(top("bird")).not.toContain("Passerine");
    expect(top("dinosaur")).toContain("Tyrannosaurus");
    const cephalopods = top("cephalopod");
    expect(cephalopods.length).toBe(new Set(cephalopods).size);
  });

  it("counts pets and farm animals in every place, as Famous, but never as a top answer", () => {
    expect(animals.judge("golden hamster", "mammal-of-ie")).toMatchObject({ result: "counted", points: TIERS[0].points });
    expect(animals.topIn("mammal-of-ie", 25).map((a) => a.name)).not.toContain("Dog");
    expect(animals.judge("dog", "animal-of-aq").result).toBe("no-fit");
  });

  it("scores by how well known the animal is, whatever name was typed", () => {
    const lion = animals.judge("panthera leo", "mammal");
    expect(lion).toMatchObject({ result: "counted", points: TIERS[0].points });
  });

  it("scores by what comes to mind, not only by what's looked up", () => {
    const points = (typed: string, categoryId: string) => {
      const g = animals.judge(typed, categoryId);
      return g.result === "counted" ? g.points : 0;
    };
    // Everyday animals few people read about…
    for (const [typed, id] of [
      ["ant", "insect"],
      ["bee", "insect"],
      ["eagle", "bird"],
      ["crow", "bird"],
      ["whale", "mammal"],
      ["zebra", "mammal-of-ke"],
      ["cow", "mammal"],
    ])
      expect(points(typed, id), typed).toBe(TIERS[0].points);
    // …and obscure ones many people do.
    for (const [typed, id] of [
      ["binturong", "mammal"],
      ["shoebill", "bird"],
      ["quokka", "mammal"],
      ["okapi", "mammal"],
    ])
      expect(points(typed, id), typed).toBe(TIERS[2].points);
    expect(points("numbat", "mammal")).toBe(TIERS[3].points);
  });

  it("scores a subspecies as its species, as well known as either", () => {
    const grizzly = animals.judge("grizzly bear", "mammal");
    expect(grizzly).toEqual(animals.judge("brown bear", "mammal"));
    const kinds = animals.all.filter((a) => a.name === "Grizzly bear" || a.name === "Brown bear");
    expect(kinds.map((a) => a.fame)).toEqual([kinds[0].fame, kinds[0].fame]);
  });

  it("scores two animals with the same name as one", () => {
    const python = animals.judge("python", "snake");
    const pythonidae = animals.judge("pythonidae", "snake");
    expect(python.result === "counted" && pythonidae.result === "counted" && python.animal.id).toBe(
      pythonidae.result === "counted" && pythonidae.animal.id,
    );
  });

  it("says when a name is too broad, or doesn't fit", () => {
    expect(animals.judge("mammal", "mammal").result).toBe("too-broad");
    expect(animals.judge("ostrich", "bird-of-prey").result).toBe("no-fit");
    expect(animals.judge("zzzz", "mammal").result).toBe("unknown");
    expect(animals.judge("tabby", "cat-breed").result).toBe("unknown");
    expect(animals.judge("pinto", "horse-breed").result).toBe("unknown");
  });

  it("calls a category's own name too broad", () => {
    for (const [typed, id] of [
      ["snake", "snake"],
      ["dinosaur", "dinosaur"],
      ["rodent", "rodent"],
      ["monkey", "monkey"],
      ["pinniped", "seal"],
      ["ray", "ray"],
    ])
      expect(animals.judge(typed, id).result, typed).toBe("too-broad");
    expect(animals.judge("snake", "reptile").result).toBe("counted");
  });

  it("tries the other animal a name means when the first doesn't fit", () => {
    expect(animals.judge("beluga", "fish")).toMatchObject({ result: "counted", animal: { name: "Beluga" } });
    expect(animals.judge("harrier", "dog-breed")).toMatchObject({ result: "counted", animal: { name: "Harrier" } });
    expect(animals.judge("roosterfish", "fish").result).toBe("counted");
    expect(animals.judge("shark", "insect").result).toBe("no-fit");
  });

  it("scores a name for two animals as the one it names (Abyssinian, the horse breed)", () => {
    expect(animals.judge("abyssinian", "horse-breed")).toMatchObject({ result: "counted", points: TIERS[3].points });
  });

  it("takes other spellings of an animal's name", () => {
    expect(animals.judge("narwal", "whale")).toMatchObject({ result: "counted", animal: { name: "Narwhal" } });
    expect(animals.judge("tuatera", "reptile")).toMatchObject({ result: "counted", animal: { name: "Tuatara" } });
    expect(animals.judge("cayman", "crocodile").result).toBe("counted");
    // A misspelling shows the card's own name.
    expect(animals.judge("titanboa", "prehistoric")).toMatchObject({ result: "counted", animal: { name: "Titanoboa" } });
  });

  it("scores ray and cricket as the animals people mean", () => {
    expect(animals.judge("ray", "fish")).toMatchObject({ result: "counted", points: TIERS[1].points });
    expect(animals.judge("cricket", "insect")).toMatchObject({ result: "counted", points: TIERS[1].points });
  });

  it("says what doesn't fit by its English name, not a Latin card's", () => {
    const g = animals.judge("Giant centipede", "mammal");
    expect(g.result === "no-fit" && g.animal.name).toBe("Giant centipede");
  });

  it("only takes a typo that starts each word right", () => {
    expect(animals.judge("gorila", "primate")).toMatchObject({ result: "counted" });
    const g = animals.judge("dung beetl", "insect");
    expect(g.result === "counted" && g.animal.name).toBe("Dung beetle");
  });

  it("doesn't take an English word for a typo of an animal, unless people type it for one", () => {
    for (const word of ["house", "shellfish", "maggot", "elegant"]) expect(animals.judge(word, "mammal").result, word).toBe("unknown");
    expect(animals.judge("stallion", "mammal")).toMatchObject({ result: "counted", animal: { name: "Horse" } });
    expect(animals.judge("hoarse", "mammal")).toMatchObject({ result: "counted", animal: { name: "Horse" } });
    expect(animals.judge("holibut", "fish")).toMatchObject({ result: "counted", animal: { name: "Halibut" } });
  });
});

describe("the categories", () => {
  it("are all in the list, each with animals people know (retired ones fell below that, but saved games use them)", () => {
    for (const c of CATEGORIES.filter((c) => !c.retired)) {
      expect(animals.topIn(c.id, 10).length, c.id).toBe(10);
      expect(c.known, c.id).toBeGreaterThanOrEqual(30);
    }
  });

  it("fill every place in the Daily hand, with 21+ each so none repeats within 3 weeks", () => {
    const live = CATEGORIES.filter((c) => !c.retired);
    for (let s = 0; s < SLOTS.length; s++) expect(live.filter((c) => slotOf(c) === s).length, SLOTS[s]).toBeGreaterThan(21);
  });

  it("give breeds their own tiers", () => {
    for (const id of ["dog-breed", "horse-breed", "cat-breed"]) {
      const tiers = getCategory(id)?.tiers ?? [];
      expect(tiers, id).toHaveLength(4);
      expect(
        tiers.every((v, i) => Number.isFinite(v) && (i === 0 || v <= tiers[i - 1])),
        id,
      ).toBe(true);
    }
  });

  it("have 3+ Famous answers and 8+ Famous or Common (breeds aside)", () => {
    for (const c of CATEGORIES.filter((c) => !c.retired && c.kind !== "breed")) {
      const tiers = animals.topIn(c.id, 8).map((a) => {
        const g = animals.judge(a.name, c.id);
        return g.result === "counted" ? g.tier : 4;
      });
      expect(tiers.filter((t) => t === 0).length, c.id).toBeGreaterThanOrEqual(3);
      expect(tiers.filter((t) => t <= 1).length, c.id).toBe(8);
    }
  });

  it("count Mackerel as a tuna or mackerel, and an easy one", () => {
    const g = animals.judge("mackerel", "tuna-mackerel");
    expect(g.result === "counted" && g.animal.name).toBe("Mackerel");
    expect(g.result === "counted" && g.tier).toBe(0);
  });

  it("list every answer by tier, A to Z, each scoring its tier when typed", () => {
    for (const id of ["mammal", "animal-of-fj", "tuna-mackerel", "blue-name", "starts-y", "dinosaur"]) {
      const tiers = animals.answersIn(id);
      expect(tiers, id).toHaveLength(5);
      const names = tiers.flat().map((a) => a.name);
      expect(new Set(names).size, id).toBe(names.length);
      for (const [t, list] of tiers.entries()) {
        const inTier = list.map((a) => a.name);
        expect(inTier, id).toEqual(list.map((a) => a.name).sort((x, y) => x.localeCompare(y)));
        for (const a of list.slice(0, 30)) {
          const g = animals.judge(a.name, id);
          if (g.result === "counted" && g.animal.id === a.id) expect(g.tier, `${id}: ${a.name}`).toBe(t);
        }
      }
    }
    const famous = (id: string) => animals.answersIn(id)[0].map((a) => a.name);
    expect(famous("mammal")).toContain("Lion");
    expect(famous("animal-of-fj")).toContain("Dog");
    expect(famous("tuna-mackerel")).toContain("Mackerel");
    expect(
      animals
        .answersIn("mammal")
        .flat()
        .map((a) => a.name),
    ).not.toContain("Hominidae");
  });

  it("keep mixed and no-breed dogs and cats out of breeds", () => {
    expect(animals.judge("mutt", "dog-breed").result).toBe("no-fit");
    expect(animals.judge("mutt", "mammal").result).toBe("counted");
    expect(animals.judge("moggy", "cat-breed").result).toBe("no-fit");
  });

  it("keep pets, pests and groups out of endangered lists", () => {
    for (const [typed, id] of [
      ["golden hamster", "endangered-of-au"],
      ["european rabbit", "endangered-of-nz"],
      ["earthworm", "endangered"],
      ["ape", "endangered"],
    ])
      expect(animals.judge(typed, id).result, `${typed} in ${id}`).toBe("no-fit");
    expect(animals.judge("european rabbit", "endangered-of-es").result).toBe("counted");
  });

  it("keep South American birds out of France", () => {
    for (const typed of ["harpy eagle", "toucan", "hoatzin", "hummingbird", "macaw"])
      expect(animals.judge(typed, "animal-of-fr").result, typed).toBe("no-fit");
    expect(animals.judge("hummingbird", "animal-of-nl").result).toBe("no-fit");
    expect(animals.judge("european robin", "animal-of-fr").result).toBe("counted");
  });

  it("keep animals brought in elsewhere out of those places' endangered lists", () => {
    for (const [typed, id] of [
      ["barbary sheep", "endangered-of-es"],
      ["burmese python", "endangered-of-us"],
      ["sambar deer", "endangered-of-au"],
    ])
      expect(animals.judge(typed, id).result, `${typed} in ${id}`).toBe("no-fit");
    expect(animals.judge("sambar deer", "endangered-of-in").result).toBe("counted");
  });

  it("count the Burmese python where it's from", () => {
    for (const id of ["snake-of-asia", "animal-of-in", "animal-of-cn", "animal-of-th", "endangered-of-cn"])
      expect(animals.judge("burmese python", id).result, id).toBe("counted");
  });

  it("count tarantulas only where real tarantulas live", () => {
    expect(animals.judge("tarantula", "animal-of-gb").result).toBe("no-fit");
    expect(animals.judge("tarantula", "animal-of-mx").result).toBe("counted");
  });

  it("don't count Homo, the genus people are in, as prehistoric", () => {
    expect(animals.judge("homo", "prehistoric-mammal").result).toBe("no-fit");
    expect(animals.judge("homo erectus", "prehistoric-mammal").result).toBe("counted");
  });

  it("keep list pages out of breeds", () => {
    expect(
      animals
        .answersIn("dog-breed")
        .flat()
        .some((a) => a.name.startsWith("List of")),
    ).toBe(false);
  });

  it("count sea cows as marine mammals", () => {
    expect(animals.judge("sea cow", "marine-mammal").result).toBe("counted");
  });
});

describe("suits", () => {
  it("gives each animal its group's suit, and a star to the rest", () => {
    const suits: [string, string][] = [
      ["lion", "paw"],
      ["golden retriever", "paw"],
      ["bald eagle", "feather"],
      ["great white shark", "fish"],
      ["axolotl", "frog"],
      ["tyrannosaurus", "scale"],
      ["king cobra", "scale"],
      ["praying mantis", "bug"],
      ["tarantula", "spider"],
      ["scorpion", "spider"],
      ["barnacle", "crab"],
      ["octopus", "shell"],
      ["jellyfish", "star"],
    ];
    expect(suits.map(([typed]) => [typed, animals.find(typed)?.suit])).toEqual(suits);
  });
});

describe("a room's categories", () => {
  const familyOfId = (id: string) => familyOf(getCategory(id)!);
  const played = (asked: string[], game: string[]) => [...asked.filter((id) => !game.includes(id)), ...game];

  it("never has two of a family or an overlap group in a game", () => {
    for (let i = 0; i < 200; i++) {
      const game = roomCategories(15, []);
      const families = game.map(familyOfId).filter(Boolean);
      expect(new Set(families).size, game.join()).toBe(families.length);
      const groups = game.flatMap((id) => [getCategory(id)!.group ?? []].flat());
      expect(new Set(groups).size, game.join()).toBe(groups.length);
    }
  });

  it("picks what the players haven't seen lately, from this room or elsewhere", () => {
    let asked: string[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < 6; i++) {
      const game = roomCategories(5, asked);
      for (const id of game) expect(seen.has(id), id).toBe(false);
      game.forEach((id) => seen.add(id));
      asked = played(asked, game);
    }
  });

  it("rarely makes the name round a colour word", () => {
    let colours = 0;
    for (let i = 0; i < 2000; i++) if (familyOfId(roomCategories(5, [])[3]) === "colour") colours++;
    expect(colours / 2000).toBeLessThan(0.1);
  });
});

describe("what a round asks", () => {
  it("says to name one animal, whatever the category", () => {
    const ask = (id: string) => promptOf(getCategory(id)!);
    expect(ask("songbird")).toBe("Name a songbird");
    expect(ask("owl")).toBe("Name an owl");
    expect(ask("tuna-mackerel")).toBe("Name a kind of tuna or mackerel");
    expect(ask("arctic-bird")).toBe("Name an Arctic bird");
    expect(ask("animal-of-ke")).toBe("Name an animal found in Kenya");
    expect(ask("mammal-of-ke")).toBe("Name a mammal found in Kenya");
    expect(ask("red-name")).toBe('Name an animal with "Red" in its name');
    expect(ask("person-name")).toBe("Name an animal named after a person");
    expect(ask("starts-b")).toBe("Name an animal that starts with B");
    for (const c of CATEGORIES) expect(promptOf(c), c.id).toMatch(/^Name (a [^aeio]|an [aeioA])/);
    // A name rule asks for an animal, not for a name.
    for (const c of CATEGORIES.filter((c) => c.kind === "name" || c.kind === "letter"))
      expect(promptOf(c), c.id).toMatch(/^Name an animal (with|that|named) /);
  });
});
