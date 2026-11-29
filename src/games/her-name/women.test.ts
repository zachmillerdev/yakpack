// Finding a woman from a typed name (women.ts), on a small made-up list. The real list has its own checks
// (data.test.ts).
import { describe, expect, it } from "vitest";
import { parseWomen, normalizeName, type WomenFile } from "./women";
import { TIERS, tierOf } from "./settings";
import { FAKE_WOMEN } from "./test/fakeWomen";
import { getCategory, promptLead } from "./categories";

const women = parseWomen(FAKE_WOMEN);
const find = (s: string) => women.find(s)?.name ?? null;

describe("finding a woman", () => {
  it.each([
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
  ])("counts %j as %s", (typed, name) => {
    expect(find(typed)).toBe(name);
  });

  it.each([
    ["a lone surname, even if listed as another name", "Curie"],
    ["a lone first name", "Marie"],
    ["a typo in a one-word name", "Cleopatre"],
    ["too many typos", "Fredda Kaloh"],
    ["the wrong first letter", "Grida Kahlo"],
    ["someone not on the list", "Taylor Swift"],
    ["nothing", "  "],
  ])("doesn't count %s", (_, typed) => {
    expect(find(typed)).toBeNull();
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

  it("gives tiers by fame rank: household names, then familiar, under the radar and deep cuts", () => {
    expect([0, 299, 300, 1499, 1500, 5999, 6000, 70_000].map(tierOf)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
    expect(TIERS.map((t) => t.points)).toEqual([1, 2, 3, 5]);
    const big: WomenFile = {
      built: "",
      women: Array.from({ length: 20_001 }, (_, i) => [i + 1, `Woman ${i}`, [], null, null]),
      categories: {},
    };
    expect(parseWomen(big).all[20_000].tier).toBe(3);
  });
});

describe("a round's prompt", () => {
  it.each([
    ["scientists", "Name women who are"],
    ["american", "Name women who are"],
    ["died-before-40", "Name women who"],
    ["born-in-africa", "Name women who"],
    ["leaders-spouses", "Name women who"],
    ["lived-to-90", "Name women who"],
    ["letter-m", "Name women whose"],
    ["matching-initials", "Name women with"],
    ["one-name", "Name women who are"],
    ["three-names", "Name women with"],
    ["word-first-names", "Name women whose"],
  ])("%s reads %j", (id, lead) => {
    expect(promptLead(getCategory(id)!)).toBe(lead);
  });
});
