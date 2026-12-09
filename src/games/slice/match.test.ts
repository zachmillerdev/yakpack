// How typed guesses are matched to answers (match.ts), one kind of guess at a time. Run with `npm test`.
import { describe, expect, it } from "vitest";
import { compactText, matchAnswer, normalizeText, type Matchable } from "./match";

const names = (...labels: string[]): Matchable[] => labels.map((label) => ({ label }));
/** The label a guess matches, or null. */
const match = (text: string, answers: Matchable[], shortcuts = true, typos = true) => {
  const i = matchAnswer(text, answers, shortcuts, typos);
  return i == null ? null : answers[i].label;
};

describe("as written", () => {
  const films = names("The Lion King", "Frozen", "Spider-Man: No Way Home", "Les Misérables", "Lilo & Stitch", "M*A*S*H");

  it("ignores capitals", () => {
    expect(match("FROZEN", films)).toBe("Frozen");
    expect(match("the lion king", films)).toBe("The Lion King");
  });
  it("ignores punctuation and extra spaces", () => {
    expect(match("  spider man no way home ", films)).toBe("Spider-Man: No Way Home");
    expect(match("mash", films)).toBe("M*A*S*H");
    expect(match("m.a.s.h.", films)).toBe("M*A*S*H");
  });
  it("ignores spaces altogether", () => {
    expect(match("spiderman: no way home", films)).toBe("Spider-Man: No Way Home");
    expect(match("lionking", films)).toBe("The Lion King");
  });
  it("ignores accents", () => {
    expect(match("les miserables", films)).toBe("Les Misérables");
  });
  it('reads "&" as "and"', () => {
    expect(match("lilo and stitch", films)).toBe("Lilo & Stitch");
  });
  it("an empty guess matches nothing", () => {
    expect(match("", films)).toBeNull();
    expect(match("  !! ", films)).toBeNull();
  });
});

describe('"the"', () => {
  const songs = names("Love the Way You Lie", "The Scientist", "Under the Bridge", "Halo");

  it("can be left off the front", () => expect(match("scientist", songs)).toBe("The Scientist"));
  it("can be added to the front", () => expect(match("the halo", songs)).toBe("Halo"));
  it("can be left out of the middle", () => {
    expect(match("love way you lie", songs)).toBe("Love the Way You Lie");
    expect(match("under bridge", songs)).toBe("Under the Bridge");
  });
  it("can be left out along with a typo", () => expect(match("love way you lye", songs)).toBe("Love the Way You Lie"));
  it('a name that is only "the" still works', () => expect(match("the the", names("The The", "The Who"))).toBe("The The"));
});

describe("common respellings", () => {
  it('"u" is "you"', () => {
    expect(match("fix u", names("Fix You", "Yellow"))).toBe("Fix You");
    expect(match("thank you next", names("Thank U, Next", "Positions"))).toBe("Thank U, Next");
  });
  it('"Mt" is "Mount"', () => expect(match("mt everest", names("Mount Everest", "K2"))).toBe("Mount Everest"));
  it("company endings can be left off", () => expect(match("apple inc", names("Apple", "Amazon"))).toBe("Apple"));
});

describe("typos", () => {
  const answers = names("Stay", "Halo", "Umbrella", "Diamonds", "Bohemian Rhapsody", "We Found Love");

  it("none are forgiven in names under 5 letters", () => {
    expect(match("stan", answers)).toBeNull();
    expect(match("hallo", answers)).toBeNull();
    expect(match("sta", answers)).toBeNull();
  });
  it("one is forgiven in names of 5 to 8 letters", () => {
    expect(match("umbrela", answers)).toBe("Umbrella");
    expect(match("diamods", answers)).toBe("Diamonds");
    expect(match("dimaonds", answers)).toBe("Diamonds"); // two letters swapped is one typo
  });
  it("but not two", () => expect(match("umbrla", answers)).toBeNull());
  it("two are forgiven in names of 9 letters or more", () => {
    expect(match("bohemian rapsody", answers)).toBe("Bohemian Rhapsody");
    expect(match("bohemien rapsody", answers)).toBe("Bohemian Rhapsody");
  });
  it("but not three", () => expect(match("bohemien rapsodi", answers)).toBeNull());
  it("a guess equally close to two answers matches neither", () => {
    expect(match("sophia", names("Sophie", "Sophis"))).toBeNull();
  });
  it("with exact spelling on, no typos are forgiven", () => {
    expect(match("sophia", names("Sophie", "Olivia"), false, false)).toBeNull();
    expect(match("SOPHIE", names("Sophie", "Olivia"), false, false)).toBe("Sophie");
  });
});

describe("numbers", () => {
  const games = names("Grand Theft Auto V", "Red Dead Redemption 2", "Toy Story 3", "Toy Story 4", "Elizabeth I", "Elizabeth II");

  it("a different number is never a typo", () => {
    expect(match("grand theft auto iv", games)).toBeNull();
    expect(match("toy story 5", games)).toBeNull();
    expect(match("red dead redemption 3", games)).toBeNull();
    expect(match("elizabeth iii", games)).toBeNull();
  });
  it("the right number still allows typos elsewhere", () => {
    expect(match("toy stori 3", games)).toBe("Toy Story 3");
    expect(match("grand theft otto v", games)).toBe("Grand Theft Auto V");
  });
  it("Roman and Arabic numerals are the same number", () => {
    expect(match("grand theft auto 5", games)).toBe("Grand Theft Auto V");
    expect(match("red dead redemption ii", games)).toBe("Red Dead Redemption 2");
    expect(match("toy story iv", games)).toBe("Toy Story 4");
    expect(match("elizabeth 2", games)).toBe("Elizabeth II");
    expect(match("elizabeth 1", games)).toBe("Elizabeth I");
    expect(match("Mission Impossible II", names("Mission: Impossible 2", "Mission: Impossible III"))).toBe("Mission: Impossible 2");
    expect(match("mission impossible 3", names("Mission: Impossible 2", "Mission: Impossible III"))).toBe("Mission: Impossible III");
    expect(match("toy stori iii", games)).toBe("Toy Story 3");
    expect(match("toy story v", games)).toBeNull();
  });
  it("a name with its number left off doesn't match", () => {
    expect(match("toy story", games)).toBeNull();
    expect(match("elizabeth", games)).toBeNull();
  });
  it('the word "I" isn\'t a number', () => {
    const songs = names("I Don't Care", "That's What I Like", "Viva la Vida");
    expect(match("dont care", songs)).toBe("I Don't Care");
    expect(match("thats what i lik", songs)).toBe("That's What I Like");
    expect(match("viv la vida", songs)).toBe("Viva la Vida");
  });
});

describe("other names (aliases)", () => {
  const answers: Matchable[] = [
    { label: "Dwayne Johnson", aliases: ["The Rock"] },
    { label: "Wii Sports", aliases: ["Sports"] },
    { label: "Wii Sports Resort", aliases: ["Sports Resort", "Resort"] },
    { label: "Gimli / Legolas", aliases: ["Gimli", "Legolas"] },
  ];

  it("count as the answer", () => {
    expect(match("the rock", answers)).toBe("Dwayne Johnson");
    expect(match("rock", answers)).toBe("Dwayne Johnson");
  });
  it("cover what's right in context", () => {
    expect(match("sports", answers, false)).toBe("Wii Sports");
    expect(match("resort", answers, false)).toBe("Wii Sports Resort");
    expect(match("sports resort", answers, false)).toBe("Wii Sports Resort");
  });
  it("cover each name in a tie", () => {
    expect(match("gimli", answers)).toBe("Gimli / Legolas");
    expect(match("legolas", answers)).toBe("Gimli / Legolas");
  });
  it("allow typos like any name", () => expect(match("legolass", answers)).toBe("Gimli / Legolas"));
});

describe("shortcuts (a lone last word)", () => {
  const people = names("Barry Bonds", "Kareem Abdul-Jabbar", "Michael Jackson", "Samuel L. Jackson", "Lake Superior", "Wilt Chamberlain");

  it("the last word of exactly one answer counts", () => {
    expect(match("bonds", people)).toBe("Barry Bonds");
    expect(match("jabbar", people)).toBe("Kareem Abdul-Jabbar");
    expect(match("abdul jabbar", people)).toBe("Kareem Abdul-Jabbar");
    expect(match("superior", people)).toBe("Lake Superior");
  });
  it("a last word shared by two answers doesn't", () => expect(match("jackson", people)).toBeNull());
  it("a first name alone doesn't", () => {
    expect(match("barry", people)).toBeNull();
    expect(match("michael", people)).toBeNull();
  });
  it("a generic word alone doesn't", () => expect(match("lake", people)).toBeNull());
  it("a generic word at the end can be left off, unless it tells things apart", () => {
    const seas = names("South China Sea", "East China Sea", "Ohio State", "Jurassic Park", "Jerry West");
    expect(match("south china", seas)).toBe("South China Sea");
    expect(match("ohio", seas)).toBeNull();
    expect(match("jurassic", seas)).toBeNull();
    expect(match("jerry", seas)).toBeNull();
  });
  it("initials and Jr. can be left out", () => {
    expect(match("samuel jackson", people)).toBe("Samuel L. Jackson");
    expect(match("robert downey", names("Robert Downey Jr.", "Tom Cruise"))).toBe("Robert Downey Jr.");
  });
  it("a long last name allows one typo", () => expect(match("chamberlin", people)).toBe("Wilt Chamberlain"));
  it("with shortcuts off, only full names and aliases count", () => {
    expect(match("bonds", people, false)).toBeNull();
    expect(match("barry bonds", people, false)).toBe("Barry Bonds");
  });
});

describe("a name cut short", () => {
  const games = names("Mario Kart DS", "Mario Kart Wii", "Super Mario Odyssey");

  it("isn't treated as a typo of the longer name", () => {
    expect(match("mario kart", games)).toBeNull();
    expect(match("super mario", games)).toBeNull();
  });
  it("unless it's listed as another name", () => {
    expect(match("mario kart", [{ label: "Mario Kart Wii", aliases: ["Mario Kart"] }, { label: "Wii Sports" }])).toBe("Mario Kart Wii");
  });
});

describe("names marked as a different thing (`not`)", () => {
  const films: Matchable[] = [
    { label: "Fast & Furious", not: ["The Fast and the Furious", "Fast and the Furious"] },
    { label: "Fast Five" },
  ];

  it("don't count as the answer, however close", () => {
    expect(match("the fast and the furious", films)).toBeNull();
    expect(match("Fast and the Furious", films)).toBeNull();
  });
  it("the answer's own name still does", () => {
    expect(match("fast and furious", films)).toBe("Fast & Furious");
    expect(match("fast & furious", films)).toBe("Fast & Furious");
  });
});

describe("blood types", () => {
  const types: Matchable[] = [
    { label: "O+", aliases: ["O positive"] },
    { label: "O−", aliases: ["O-", "O negative"] },
    { label: "AB+", aliases: ["AB positive"] },
  ];

  it("keep their sign", () => {
    expect(match("o+", types, false)).toBe("O+");
    expect(match("o-", types, false)).toBe("O−");
    expect(match("o neg", [{ label: "O−", aliases: ["O-", "O neg"] }], false)).toBe("O−");
  });
  it("a bare letter matches nothing", () => expect(match("o", types, false)).toBeNull());
});

describe("normalizeText and compactText", () => {
  it("normalize as documented", () => {
    expect(normalizeText("The Burj Khalifa!")).toBe("burj khalifa");
    expect(normalizeText("Mt. Everest")).toBe("mount everest");
    expect(normalizeText("Beyoncé")).toBe("beyonce");
    expect(normalizeText("O-")).toBe("o negative");
    expect(compactText("Spider-Man")).toBe(compactText("spiderman"));
  });
});
