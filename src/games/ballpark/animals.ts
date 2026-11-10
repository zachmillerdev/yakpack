// Top speeds of 100 well-known animals, for "What is the top speed of X?" questions.
// Speeds vary a lot between sources and individual animals, so each one names where its number comes from.
// Where a source gives a range, the top of the range is used.

export type Motion = "run" | "fly" | "swim" | "dive";

export interface Animal {
  name: string;
  /** Top speed in miles per hour. */
  mph: number;
  /** How it reaches that speed. Decides how the question is worded. */
  motion: Motion;
  /** Extra context for the reveal. */
  note?: string;
  source: { label: string; url: string };
}

const soa = (slug?: string) => ({
  label: "Speed of Animals",
  url: slug ? `https://www.speedofanimals.com/animals/${slug}` : "https://www.speedofanimals.com/",
});
const SOA_AIR = { label: "Speed of Animals", url: "https://www.speedofanimals.com/air" };
const SOA_INSECT = { label: "Speed of Animals", url: "https://www.speedofanimals.com/insect" };
const WIKI = { label: "Fastest animals (Wikipedia)", url: "https://en.wikipedia.org/wiki/Fastest_animals" };
const TPWD = {
  label: "Texas Parks and Wildlife, animal speeds",
  url: "https://tpwd.texas.gov/publications/nonpwdpubs/young_naturalist/animals/animal_speeds/",
};
const IFAW = { label: "IFAW, fastest animals on Earth", url: "https://www.ifaw.org/journal/fastest-animals-on-earth" };
const OLYMPIANS = { label: "Animal Olympians (University of Hawaiʻi)", url: "https://www.pbrc.hawaii.edu/~petra/animal_olympians.html" };

const list: [string, number, Motion, { label: string; url: string }, string?][] = [
  // ── On land ──
  ["cheetah", 75, "run", soa("cheetah"), "Cheetahs can only keep this up for a few hundred meters."],
  ["pronghorn", 61, "run", soa("pronghorn"), "Pronghorn can also keep up a fast pace for miles, far longer than a cheetah."],
  ["springbok", 55, "run", WIKI],
  ["horse", 55, "run", soa("horse"), "That's a Quarter Horse sprinting a short distance."],
  ["wildebeest", 40, "run", soa("wildebeest")],
  ["Thomson's gazelle", 40, "run", soa("thomsons_gazelle")],
  ["impala", 50, "run", WIKI],
  ["lion", 50, "run", soa("lion")],
  ["jackrabbit", 45, "run", WIKI],
  ["African wild dog", 45, "run", soa("african_wild_dog")],
  ["red kangaroo", 44, "run", soa("kangaroo")],
  ["greyhound", 40, "run", soa("greyhound"), "Greyhounds are the fastest dog breed."],
  ["zebra", 40, "run", soa("zebra")],
  ["coyote", 43, "run", soa("coyote")],
  ["gray fox", 42, "run", soa("gray_fox")],
  ["elk", 45, "run", soa("elk")],
  ["ostrich", 44, "run", soa("ostrich"), "Ostriches are the fastest animal on two legs."],
  ["emu", 31, "run", WIKI],
  ["cassowary", 31, "run", WIKI],
  ["spotted hyena", 40, "run", soa("spotted_hyena")],
  ["giraffe", 32, "run", soa("giraffe")],
  ["tiger", 40, "run", WIKI],
  ["leopard", 36, "run", IFAW],
  ["African buffalo", 35, "run", WIKI],
  ["black rhinoceros", 34, "run", WIKI],
  ["warthog", 34, "run", WIKI],
  ["grizzly bear", 35, "run", soa("grizzly_bear")],
  ["polar bear", 19, "run", soa("polar_bear")],
  ["gray wolf", 35, "run", { label: "National Park Service, Yellowstone wolf facts", url: "https://www.nps.gov/articles/yellowstone-wolf-facts.htm" }],
  ["moose", 40, "run", TPWD],
  ["bison", 35, "run", TPWD],
  ["white-tailed deer", 30, "run", soa("white_tailed_deer")],
  ["house cat", 30, "run", soa("domestic_cat")],
  ["rabbit", 30, "run", soa("rabbit")],
  ["human", 28, "run", WIKI, "That's Usain Bolt at his fastest, during his 100 m world record in 2009."],
  ["wombat", 25, "run", WIKI],
  ["hippopotamus", 19, "run", WIKI],
  ["African elephant", 25, "run", soa("elephant")],
  ["Asian elephant", 16, "run", WIKI],
  ["roadrunner", 20, "run", soa("roadrunner")],
  ["black mamba", 14, "run", WIKI, "Black mambas are among the fastest snakes."],
  ["green iguana", 22, "run", WIKI],
  ["Komodo dragon", 12, "run", WIKI],
  ["American alligator", 15, "run", { label: "National Park Service, American alligator", url: "https://www.nps.gov/bicy/planyourvisit/upload/American-Alligator_508-Compliant.pdf" }],
  ["raccoon", 15, "run", WIKI],
  ["pig", 11, "run", soa("pig")],
  ["squirrel", 12, "run", soa("squirrel")],
  ["house mouse", 8.1, "run", soa("house_mouse")],
  ["Galápagos tortoise", 0.2, "run", soa("galapagos_tortoise")],
  ["patas monkey", 34, "run", OLYMPIANS, "Patas monkeys are the fastest primates."],
  ["cockroach", 3.4, "run", OLYMPIANS, "For its size, that's like a person running about 200 mph."],
  ["Mongolian wild ass", 40, "run", soa("wild_ass")],
  ["eland", 43, "run", WIKI],

  // ── In the air ──
  ["peregrine falcon", 240, "dive", WIKI, "That's in a hunting dive (a stoop), the fastest any animal moves. In level flight it's much slower."],
  ["golden eagle", 150, "dive", IFAW, "That's in a dive."],
  ["white-throated needletail", 105, "fly", WIKI, "This swift is often called the fastest bird in level flight, though the record isn't confirmed."],
  ["Mexican free-tailed bat", 100, "fly", WIKI, "Measured in level flight in 2016, which surprised researchers."],
  ["frigatebird", 95, "fly", SOA_AIR],
  ["racing pigeon", 93, "fly", WIKI],
  ["albatross", 79, "fly", WIKI, "That's a grey-headed albatross riding a storm wind."],
  ["hummingbird", 61, "dive", WIKI, "That's a male Anna's hummingbird in its courtship dive: about 385 body lengths a second."],
  ["mallard", 65, "fly", SOA_AIR],
  ["California condor", 56, "fly", SOA_AIR],
  ["red-tailed hawk", 121, "dive", SOA_AIR, "That's in a dive."],
  ["gannet", 62, "dive", SOA_AIR, "Gannets plunge into the sea to catch fish."],
  ["crow", 45, "fly", TPWD],
  ["starling", 50, "fly", TPWD],
  ["sparrow", 40, "fly", TPWD],
  ["blue jay", 25, "fly", TPWD],
  ["pelican", 30, "fly", TPWD],
  ["seagull", 35, "fly", TPWD],
  ["heron", 40, "fly", TPWD],
  ["pheasant", 40, "fly", TPWD],
  ["mourning dove", 60, "fly", TPWD],
  ["quail", 45, "fly", TPWD],

  // ── Insects ──
  ["dragonfly", 18, "fly", SOA_INSECT],
  ["housefly", 4.5, "fly", SOA_INSECT],
  ["mosquito", 1.2, "fly", SOA_INSECT],
  ["honeybee", 20, "fly", { label: "British Beekeepers Association", url: "https://www.bbka.org.uk/FAQs/how-fast-can-honey-bees-fly" }],
  ["locust", 21, "fly", OLYMPIANS],

  // ── In the water ──
  ["sailfish", 68, "swim", soa("sailfish"), "Sailfish are often called the fastest fish."],
  ["striped marlin", 50, "swim", soa("striped_marlin")],
  ["swordfish", 60, "swim", soa("swordfish")],
  ["bluefin tuna", 44, "swim", soa("bluefin_tuna")],
  ["mako shark", 31, "swim", soa("mako_shark"), "Makos are the fastest sharks."],
  ["great white shark", 25, "swim", soa("great_white_shark")],
  ["tiger shark", 20, "swim", soa("tiger_shark")],
  ["orca", 30, "swim", soa("killer_whale")],
  ["blue whale", 31, "swim", soa("blue_whale"), "In short bursts. Blue whales usually cruise at about 5 mph."],
  ["humpback whale", 17, "swim", soa("humpback_whale")],
  ["sperm whale", 22, "swim", WIKI],
  ["bottlenose dolphin", 22, "swim", soa("bottlenose_dolphin")],
  ["sea lion", 13, "swim", soa("california_sea_lion")],
  ["gentoo penguin", 22, "swim", soa("gentoo_penguin"), "Gentoos are the fastest penguins."],
  ["emperor penguin", 4.7, "swim", soa("emperor_penguin")],
  ["sea otter", 5.6, "swim", soa("sea_otter")],
  ["barracuda", 27, "swim", soa("barracuda")],
  ["flying fish", 35, "swim", soa("flying_fish"), "They build up speed underwater, then glide through the air."],
  ["American eel", 2.4, "swim", soa("american_eel")],
  ["leatherback sea turtle", 22, "swim", WIKI, "Leatherbacks are the fastest reptiles in the water."],
];

export const ANIMALS: Animal[] = list.map(([name, mph, motion, source, note]) => ({ name, mph, motion, source, note }));
