// The lists Ballpark players pick answers from (countries, presidents, languages) and how they're searched.
// Run with `npm test`.
import { describe, expect, it } from "vitest";
import { findOption, optionName, PICKERS, suggestOptions, type PickKind } from "./pickers";
import { LATEST_PRESIDENT, PRESIDENTS } from "../../lib/data/presidents";

const kinds = Object.keys(PICKERS) as PickKind[];

describe("the pick lists", () => {
  const each = (check: (kind: PickKind, options: (typeof PICKERS)[PickKind]["options"]) => void) => {
    for (const kind of kinds) check(kind, PICKERS[kind].options);
  };
  it("has unique ids and names", () =>
    each((_, options) => {
      const ids = options.map((o) => o.id);
      expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
      const names = options.map((o) => o.name.toLowerCase());
      expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
    }));

  it("finds every option by its name and each of its other names", () =>
    each((kind, options) => {
      for (const o of options) {
        expect(findOption(kind, o.name)?.id, o.name).toBe(o.id);
        for (const alias of o.aliases) expect(findOption(kind, alias)?.id, alias).toBe(o.id);
      }
    }));

  it("has a number for every option", () =>
    each((kind, options) => {
      for (const o of options) {
        const v = PICKERS[kind].value(o.id, 1);
        expect(Number.isFinite(v), o.name).toBe(true);
        expect(v!).toBeGreaterThan(0);
      }
    }));

  it("suggests each option when its name is typed", () =>
    each((kind, options) => {
      for (const o of options)
        expect(
          suggestOptions(kind, o.name, 50).map((s) => s.id),
          o.name,
        ).toContain(o.id);
    }));
});

describe("findOption", () => {
  it('ignores capitals, accents, punctuation and a leading "the"', () => {
    expect(findOption("country", "the netherlands")?.name).toBe("Netherlands");
    expect(findOption("country", "netherlands")?.name).toBe("Netherlands");
    expect(findOption("country", "COTE D'IVOIRE")?.name).toBe("Ivory Coast");
    expect(findOption("country", "usa")?.name).toBe("United States");
    expect(findOption("president", "abe lincoln")?.name).toBe("Abraham Lincoln");
  });

  it("finds nothing for partial or made-up names", () => {
    expect(findOption("country", "")).toBeUndefined();
    expect(findOption("country", "nether")).toBeUndefined();
    expect(findOption("country", "Atlantis")).toBeUndefined();
  });
});

describe("suggestOptions", () => {
  it("suggests nothing until something is typed", () => {
    expect(suggestOptions("country", "")).toEqual([]);
    expect(suggestOptions("country", "   ")).toEqual([]);
  });

  it("matches the start of any word", () => {
    const names = suggestOptions("country", "kor").map((o) => o.name);
    expect(names).toEqual(expect.arrayContaining(["North Korea", "South Korea"]));
  });

  it("puts names that start with the text first", () => {
    expect(suggestOptions("country", "ind")[0].name).toBe("India");
  });

  it("shows at most 6 by default", () => {
    expect(suggestOptions("country", "a").length).toBeLessThanOrEqual(6);
  });

  it("finds options by their other names too", () => {
    expect(suggestOptions("country", "holl").map((o) => o.name)).toContain("Netherlands");
  });
});

describe("presidents", () => {
  it("cover every number from 1 to the latest, once each", () => {
    const numbers = PRESIDENTS.flatMap((p) => p.numbers).sort((a, b) => a - b);
    expect(numbers).toEqual(Array.from({ length: LATEST_PRESIDENT }, (_, i) => i + 1));
  });

  it("count Cleveland and Trump as whichever of their numbers is closer", () => {
    const cleveland = PRESIDENTS.find((p) => p.name === "Grover Cleveland")!;
    expect(PICKERS.president.value(cleveland.id, 21)).toBe(22);
    expect(PICKERS.president.value(cleveland.id, 25)).toBe(24);
    const trump = PRESIDENTS.find((p) => p.name === "Donald Trump")!;
    expect(PICKERS.president.value(trump.id, 44)).toBe(45);
    expect(PICKERS.president.value(trump.id, 48)).toBe(47);
  });

  it("are described with their numbers", () => {
    const trump = PRESIDENTS.find((p) => p.name === "Donald Trump")!;
    expect(PICKERS.president.describe(trump.id)).toBe("Donald Trump (45th and 47th)");
    expect(optionName("president", trump.id)).toBe("Donald Trump");
  });
});
