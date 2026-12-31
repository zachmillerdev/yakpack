import { describe, expect, it } from "vitest";
import FEATURED from "../src/games/her-name/data/featured.json";
import { categoryToFeature, commonsPhoto, crimesPrompt, saysYes } from "./her-name-featured";

describe("Woman of the day's photo", () => {
  it("takes a Commons photo, from its original file or a thumbnail of it", () => {
    const want = {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a8/Clark_(cropped).JPG/500px-Clark_(cropped).JPG",
      file: "Clark_(cropped).JPG",
    };
    expect(commonsPhoto({ source: "https://upload.wikimedia.org/wikipedia/commons/a/a8/Clark_(cropped).JPG", width: 1571 })).toEqual(want);
    expect(
      commonsPhoto({
        source:
          "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a8/Clark_(cropped).JPG/1280px-Clark_(cropped).JPG?utm_source=en.wikipedia.org",
        width: 1571,
      }),
    ).toEqual(want);
  });

  it("turns a TIFF into a JPEG thumbnail, which browsers can show", () => {
    expect(
      commonsPhoto({
        source: "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b4/Shelley.tif/lossy-page1-1280px-Shelley.tif.jpg?utm_source=x",
        width: 1733,
      }),
    ).toEqual({ url: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b4/Shelley.tif/500px-Shelley.tif.jpg", file: "Shelley.tif" });
  });

  it("leaves out photos that aren't on Commons", () => {
    expect(commonsPhoto({ source: "https://upload.wikimedia.org/wikipedia/en/a/a8/Poster.jpg", width: 800 })).toBeNull();
    expect(commonsPhoto(undefined)).toBeNull();
  });
});

describe("Woman of the day's crimes check", () => {
  it("reads Claude's one-word answer", () => {
    for (const yes of ["Yes", "yes", "**Yes**", "Yes.", " yes\n"]) expect(saysYes(yes), yes).toBe(true);
    for (const no of ["No", "**No**", "no.", "", "Yesterday", "I'd say yes"]) expect(saysYes(no), no).toBe(false);
  });

  it("asks about her by name, with her description and article", () => {
    const prompt = crimesPrompt({ name: "Ann Example", description: "American fraudster", extract: "Ann Example ran a scam." });
    expect(prompt).toContain("Should Ann Example be left out");
    expect(prompt).toContain("Wikipedia's description: American fraudster");
    expect(prompt).toContain("<text>\nAnn Example ran a scam.\n</text>");
    expect(crimesPrompt({ name: "Ann Example", description: null, extract: "x" })).not.toContain("description:");
  });
});

it("features a woman from the day's category with the most not featured yet", () => {
  const singers = (FEATURED as unknown as Record<string, [number, string][]>).singers.map(([id]) => id);
  expect(categoryToFeature(["swimmers", "singers"], new Set())).toBe("singers");
  expect(categoryToFeature(["singers", "poets"], new Set())).toBe("singers");
  expect(categoryToFeature(["singers", "poets"], new Set(singers))).toBe("poets");
  // One this version doesn't have (or with nobody to feature) is passed over.
  expect(categoryToFeature(["no-such-category", "swimmers"], new Set())).toBe("swimmers");
  expect(categoryToFeature(["no-such-category"], new Set())).toBeUndefined();
});
