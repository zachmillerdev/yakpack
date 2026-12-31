// Finding a woman from a typed name (women.ts), on a small made-up list. The real list has its own checks
// (data.test.ts).
import { describe, expect, it } from "vitest";
import { parseWomen, normalizeName, type WomenFile } from "./women";
import { TIERS, tierOf, tierOfPoints } from "./settings";
import { answerOf } from "./lib/answer";
import { FAKE_WOMEN } from "./test/fakeWomen";
import { CATEGORIES, getCategory, promptOf } from "./categories";

const women = parseWomen(FAKE_WOMEN);
const find = (s: string) => women.find(s)?.name ?? null;

describe("finding a woman", () => {
  it("counts names typed with typos, accents and other names", () => {
    for (const row of [
      ["Marie Curie", "Marie Curie"],
      ["  marie   CURIE! ", "Marie Curie"],
      ["Maria Sklodowska-Curie", "Marie Curie"],
      ["Beyonce", "Beyoncé"],
      ["Queen Bey", "Beyoncé"],
      ["Cleopatra", "Cleopatra"],
      ["Ruth Ginsburg", "Ruth Bader Ginsburg"],
      ["Frida Khalo", "Frida Kahlo"],
      ["Rosalind Frankin", "Rosalind Franklin"],
      ["Ada Lovlace", "Ada Lovelace"],
    ]) {
      const [typed, name] = row;
      expect(find(typed), JSON.stringify(row)).toBe(name);
    }
  });

  it("doesn't count vague names, too many typos or people not on the list", () => {
    for (const row of [
      ["a lone surname, even if listed as another name", "Curie"],
      ["a lone first name", "Marie"],
      ["a typo in a one-word name", "Cleopatre"],
      ["too many typos", "Fredda Kaloh"],
      ["the wrong first letter", "Grida Kahlo"],
      ["someone not on the list", "Taylor Swift"],
      ["nothing", "  "],
    ]) {
      const [_, typed] = row;
      expect(find(typed), JSON.stringify(row)).toBeNull();
    }
  });

  it("counts a one-word other name only when it belongs to one woman", () => {
    const list = parseWomen({
      built: "",
      women: [
        [1, "Oprah Winfrey", ["Oprah", "Queen"], null, null],
        [2, "Queen Latifah", ["Queen"], null, null],
        [3, "Victoria", [], null, null],
        [4, "Victoria Beckham", ["Victoria"], null, null],
      ],
      categories: {},
    });
    expect(list.find("Oprah")?.name).toBe("Oprah Winfrey");
    expect(list.find("Queen")).toBeNull();
    // Her own name beats someone else's nickname.
    expect(list.find("Victoria")?.name).toBe("Victoria");
  });

  it("doesn't count a first name for someone less known than another woman with it", () => {
    const list = parseWomen({
      built: "",
      women: [
        [1, "Hillary Clinton", [], null, null],
        [2, "Hillary Scott", ["Hillary"], null, null],
        [3, "Oprah Winfrey", ["Oprah"], null, null],
        [4, "Oprah Jones", [], null, null],
      ],
      categories: {},
    });
    expect(list.find("hillary")).toBeNull();
    expect(list.find("oprah")?.name).toBe("Oprah Winfrey");
  });

  it("takes numbers for roman numerals, and never reads a different number as a typo", () => {
    const list = parseWomen({
      built: "",
      women: [
        [1, "Elizabeth II", ["Queen Elizabeth II"], null, null],
        [2, "Elizabeth I", ["Queen Elizabeth I"], null, null],
        [3, "Mary I", [], null, null],
      ],
      categories: {},
    });
    expect(list.find("Elizabeth 2")?.name).toBe("Elizabeth II");
    expect(list.find("elizabeth 2nd")?.name).toBe("Elizabeth II");
    expect(list.find("Elizabeth 1")?.name).toBe("Elizabeth I");
    expect(list.find("Queen Elizabeth 2")?.name).toBe("Elizabeth II");
    expect(list.find("Queen Elizabth 1")?.name).toBe("Elizabeth I"); // a typo, but the right number
    expect(list.find("Mary 2")).toBeNull();
    expect(list.find("Queen Elizabeth III")).toBeNull();
  });

  it("tries a name without a title in front, when it isn't found with it", () => {
    const list = parseWomen({
      built: "",
      women: [
        [1, "Elizabeth II", [], null, null],
        [2, "Cleopatra", [], null, null],
        [3, "Joan of Arc", [], null, null],
        [4, "Lady Gaga", [], null, null],
        [5, "Victoria Eugenie", ["Ena"], null, null],
      ],
      categories: {},
    });
    expect(list.find("Queen Elizabeth 2")?.name).toBe("Elizabeth II");
    expect(list.find("Queen Cleopatra")?.name).toBe("Cleopatra");
    expect(list.find("Saint Joan of Arc")?.name).toBe("Joan of Arc");
    expect(list.find("St. Joan of Arc")?.name).toBe("Joan of Arc");
    expect(list.find("Lady Gaga")?.name).toBe("Lady Gaga");
    // One word left must be a woman's own name, not a nickname.
    expect(list.find("Ena")?.name).toBe("Victoria Eugenie");
    expect(list.find("Princess Ena")).toBeNull();
    expect(list.find("Queen")).toBeNull();
  });

  it("strips accents, punctuation and bracketed notes", () => {
    expect(normalizeName("Sinéad O’Connor (singer)")).toBe("sinead oconnor");
  });
});

describe("categories and tiers", () => {
  it("reads each category's ranks from the gaps", () => {
    expect(women.categories.get("scientists")).toEqual([0, 3, 5, 7]);
    expect(women.byId.get(7259)).toMatchObject({ rank: 3, born: 1815, died: 1852 });
  });

  it("gives tiers by fame rank, from household names to hidden gems", () => {
    expect([0, 299, 300, 1499, 1500, 5999, 6000, 19_999, 20_000, 70_000].map(tierOf)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
    expect(TIERS.map((t) => t.points)).toEqual([10, 20, 35, 60, 100]);
    expect([0, 10, 60, 100, 99].map(tierOfPoints)).toEqual([null, 0, 3, 4, null]);
    const big: WomenFile = {
      built: "",
      women: Array.from({ length: 20_001 }, (_, i) => [i + 1, `Woman ${i}`, [], null, null]),
      categories: {},
    };
    expect(parseWomen(big).all[20_000].tier).toBe(4);
  });

  it("scores a woman by how easy she is to think of in a graded category, and by her fame in the others", () => {
    const graded = parseWomen({ ...FAKE_WOMEN, grades: { scientists: "0412" } });
    const lovelace = graded.all[3];
    expect(graded.tierIn("scientists", lovelace)).toBe(4);
    expect(graded.tierIn("scientists", graded.all[7])).toBe(2);
    expect(graded.tierIn("born-1800s", lovelace)).toBe(0);
    // Not in the category, or no category at all (Name them all).
    expect(graded.tierIn("scientists", graded.all[1])).toBe(0);
    expect(graded.tierIn(undefined, lovelace)).toBe(0);
  });

  it("takes the least known of several as a round's answer (roll calls from when you named as many as you could)", () => {
    expect(answerOf([])).toBeNull();
    expect(answerOf([women.all[1], women.all[3], women.all[2]])).toBe(women.all[3]);
  });
});

describe("a round's prompt", () => {
  it("asks for one woman, in words that fit its category", () => {
    for (const [id, lead, title] of [
      ["scientists", "Name a woman who is", "A scientist"],
      ["actress-singers", "Name a woman who is", "An actress who also sings"],
      ["american", "Name a woman who is", "American"],
      ["royalty", "Name a woman who is", "Royalty"],
      ["one-name", "Name a woman who is", "Known by one name"],
      ["alive-over-80", "Name a woman who is", "Alive and over 80"],
      ["born-in-africa", "Name a woman who was", "Born in Africa"],
      ["leaders-spouses", "Name a woman who has been", "Married to a world leader"],
      ["died-before-40", "Name a woman who", "Died before 40"],
      ["lived-to-90", "Name a woman who", "Lived to 90 or older"],
      ["letter-m", "Name a woman whose", "First name starts with M"],
      ["word-first-names", "Name a woman whose", "First name is also a word"],
      ["job-surnames", "Name a woman whose", "Last name is a job"],
      ["place-names", "Name a woman with", "A place in her name"],
      ["marvel", "Name a woman who has", "Been in a Marvel movie"],
      ["disney", "Name a woman who has", "Voiced a Disney or Pixar character"],
      ["dwts", "Name a woman who has", "Competed on Dancing with the Stars"],
      ["walk-of-fame", "Name a woman who", "Has a star on the Hollywood Walk of Fame"],
      ["matching-initials", "Name a woman with", "Matching initials"],
      ["three-names", "Name a woman with", "A three-part name"],
      ["child-stars", "Name a woman who", "Was a child star"],
      ["friends", "Name a woman who has", "Been on Friends"],
      ["halftime", "Name a woman who has", "Performed at a Super Bowl halftime show"],
      ["number-ones", "Name a woman who", "Had a US number one song"],
      ["girl-groups", "Name a woman who has", "Been in a girl group"],
      ["billionaires", "Name a woman who is", "A billionaire"],
      ["ran-for-president", "Name a woman who", "Ran for US president or vice president"],
      ["president-surnames", "Name a woman who", "Shares a last name with a US president"],
      ["palindrome-first-names", "Name a woman whose", "First name is the same backwards"],
      ["named-jennifer", "Name a woman who is", "Named Jennifer"],
      ["named-katherine", "Name a woman who is", "Named Kate or Katherine"],
      ["mc-o-surnames", "Name a woman whose", "Last name starts with Mc or O'"],
      ["black-mirror", "Name a woman who has", "Been on Black Mirror"],
      ["mens-names", "Name a woman whose", "First name is often a man's"],
    ])
      expect(promptOf(getCategory(id)!), id).toEqual({ lead, title });
  });

  it("never asks for several (a new category needs its `one`)", () => {
    const plural = CATEGORIES.filter((c) => promptOf(c).lead.endsWith("who is"))
      .filter((c) => !/^An? /.test(promptOf(c).title))
      .map((c) => c.title);
    expect(plural.filter((t) => /s\b(?!h)/.test(t.replace(/Swiss|Russian/g, "")))).toEqual([]);
  });
});
