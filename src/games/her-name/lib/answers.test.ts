// The list of everyone who counts in a round (the results page's "All answers"), on a small made-up list.
import { describe, expect, it } from "vitest";
import { parseWomen, type Woman } from "../women";
import { FAKE_WOMEN } from "../test/fakeWomen";
import { answersIn, searchAnswers } from "./answers";

// Scientists: Curie and Goodall are easy answers there, Lovelace and Franklin the hardest.
const women = parseWomen({ ...FAKE_WOMEN, grades: { scientists: "0404" } });
const names = (groups: Woman[][]) => groups.map((g) => g.map((w) => w.name));
const groups = answersIn(women, "scientists");

describe("all of a round's answers", () => {
  it("groups them by what they score in that category, A to Z", () => {
    expect(names(groups)).toEqual([["Jane Goodall", "Marie Curie"], [], [], [], ["Ada Lovelace", "Rosalind Franklin"]]);
  });

  it("puts an accented name with its plain letter", () => {
    const list = parseWomen({
      built: "",
      women: [
        [1, "Zoe", [], null, null],
        [2, "Éva", [], null, null],
        [3, "Dua", [], null, null],
      ],
      categories: { all: [0, 1, 1] },
    });
    expect(names(answersIn(list, "all"))[0]).toEqual(["Dua", "Éva", "Zoe"]);
  });

  it("is empty for a category the list doesn't have", () => {
    expect(answersIn(women, "nope").flat()).toEqual([]);
  });
});

describe("searching them", () => {
  const search = (typed: string) => names(searchAnswers(women, groups, typed)).flat();
  it("finds part of a name, in any case", () => {
    expect(search("  FRANK")).toEqual(["Rosalind Franklin"]);
    expect(search("ie")).toEqual(["Marie Curie"]);
  });
  it("finds another name of hers, or a typo", () => {
    expect(search("Augusta Ada King")).toEqual(["Ada Lovelace"]);
    expect(search("Rosalind Frankin")).toEqual(["Rosalind Franklin"]);
  });
  it("leaves out women who don't count there", () => {
    expect(search("Beyoncé")).toEqual([]);
    expect(search("Queen Bey")).toEqual([]);
  });
  it("shows everyone when nothing's typed", () => {
    expect(search(" ")).toHaveLength(4);
  });
});
