// Checks every Slice category's data, and what players can type in the free-typing ones (see categories.expectations.ts).
// Run with `npm test`.
import { describe, expect, it } from "vitest";
import { CATEGORIES, MAX_ANSWERS, MIN_ANSWERS, TOPICS, matchTyped, pickCategoryIds, type Category } from "./categories";
import { LISTS } from "./lists";
import { ARTIST_SONGS_OUTSIDE_TOP_8, EXPECTATIONS, PICK_EXPECTATIONS } from "./categories.expectations";

/** The answer a typed guess counts as in a category (its label), or null if it's wrong. */
const guess = (c: Category, text: string): string | null => {
  const i = matchTyped(c, text);
  return i == null ? null : c.answers[i].label;
};

const typed = CATEGORIES.filter((c) => !c.list);
const picked = CATEGORIES.filter((c) => c.list);
const isArtist = (c: Category) => c.id in ARTIST_SONGS_OUTSIDE_TOP_8;

describe("every category", () => {
  it("is counted right for the games page (vite.config.ts counts them without loading them)", () => {
    expect(__SLICE_CATEGORY_COUNT__).toBe(CATEGORIES.length);
  });

  it("has a unique id", () => {
    const ids = CATEGORIES.map((c) => c.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  it.each(CATEGORIES.filter((c) => c.note).map((c) => [c.id, c] as const))("%s: a note of one sentence that names no answer", (_, c) => {
    // The note shows while the category is played, so it mustn't give anything away.
    const note = c.note!;
    expect(note.split(/(?<=[.!?])\s+(?=[A-Z0-9"'])/), "one sentence").toHaveLength(1);
    const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const names = c.answers.flatMap((a) => {
      const option = c.list ? LISTS[c.list].options.find((o) => o.id === a.id) : undefined;
      return [a.label, ...(a.aliases ?? []), ...(option ? [option.name] : [])];
    });
    const named = names.filter((n) => n.length >= 3 && new RegExp(`(^|[^\\p{L}])${esc(n)}($|[^\\p{L}])`, "iu").test(note));
    expect(named, "answers named in the note").toEqual([]);
  });

  it.each(CATEGORIES.map((c) => [c.id, c] as const))("%s: 5 to 8 answers, worth 100 points in total, biggest first", (_, c) => {
    expect(c.answers.length).toBeGreaterThanOrEqual(MIN_ANSWERS);
    expect(c.answers.length).toBeLessThanOrEqual(MAX_ANSWERS);
    expect(c.answers.reduce((sum, a) => sum + a.points, 0)).toBe(100);
    expect(new Set(c.answers.map((a) => a.id)).size).toBe(c.answers.length);
    for (const a of c.answers) expect(a.points).toBeGreaterThanOrEqual(1);
    // Biggest slice first ("least" categories run the other way: smallest value first).
    const points = c.answers.map((a) => a.points);
    expect(points).toEqual([...points].sort((x, y) => y - x));
  });
});

describe("topics", () => {
  it("gives every category a topic, and every topic a few categories", () => {
    for (const c of CATEGORIES) expect(Object.keys(TOPICS), c.id).toContain(c.topic);
    for (const t of Object.keys(TOPICS)) expect(CATEGORIES.filter((c) => c.topic === t).length, t).toBeGreaterThanOrEqual(3);
  });

  it("picks a game's categories from different topics", () => {
    let seed = 1;
    const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let game = 0; game < 50; game++) {
      const ids = pickCategoryIds(10, random);
      const topics = ids.map((id) => CATEGORIES.find((c) => c.id === id)!.topic);
      expect(ids).toHaveLength(10);
      expect(new Set(topics).size).toBe(10);
    }
  });

  it("only repeats a topic in a game longer than there are topics", () => {
    const count = Object.keys(TOPICS).length + 3;
    const ids = pickCategoryIds(count);
    expect(new Set(ids).size).toBe(count);
    expect(new Set(ids.map((id) => CATEGORIES.find((c) => c.id === id)!.topic)).size).toBe(Object.keys(TOPICS).length);
  });
});

describe("pick-from-a-list categories", () => {
  it.each(picked.map((c) => [c.id, c] as const))("%s: every answer is on its list", (_, c) => {
    const onList = new Set(LISTS[c.list!].options.map((o) => o.id));
    const missing = c.answers.flatMap((a) => [a.id, ...(a.altIds ?? [])]).filter((id) => !onList.has(id));
    expect(missing).toEqual([]);
  });

  it.each(picked.map((c) => [c.id, c] as const))("%s: the list has wrong answers too", (_, c) => {
    // Suggestions come from the list as you type, so a list of only right answers would give them away.
    expect(LISTS[c.list!].options.length).toBeGreaterThan(c.answers.length * 2);
  });

  it("each has expectations written for it, with at least 3 wrong picks", () => {
    const missing = picked.filter((c) => (PICK_EXPECTATIONS[c.id]?.no.length ?? 0) < 3).map((c) => c.id);
    expect(missing, "add these to PICK_EXPECTATIONS in categories.expectations.ts").toEqual([]);
  });

  it("no expectations are left over for categories that don't exist", () => {
    const ids = new Set(picked.map((c) => c.id));
    expect(Object.keys(PICK_EXPECTATIONS).filter((id) => !ids.has(id))).toEqual([]);
  });

  describe.each(picked.map((c) => [c.id, c] as const))("%s", (_, c) => {
    /** The answer picking this list option (by its name or another name for it) counts as (its label), or null. */
    const pick = (name: string): string | null => {
      const option = LISTS[c.list!].options.find((o) => o.name === name || o.aliases.includes(name));
      expect(option, `"${name}" isn't on the ${c.list} list`).toBeDefined();
      const a = c.answers.find((a) => a.id === option!.id || a.altIds?.includes(option!.id));
      return a?.label ?? null;
    };
    const { ok, no } = PICK_EXPECTATIONS[c.id] ?? { ok: {}, no: [] };
    it.each(Object.entries(ok))('picking "%s" counts as %s', (name, label) => expect(pick(name)).toBe(label));
    it.each(no)('picking "%s" is wrong', (name) => expect(pick(name)).toBeNull());
  });
});

describe("free-typing categories", () => {
  it("each has expectations written for it", () => {
    const missing = typed.filter((c) => !(c.id in EXPECTATIONS) && !isArtist(c)).map((c) => c.id);
    expect(missing, "add these to categories.expectations.ts").toEqual([]);
  });

  it("no expectations are left over for categories that don't exist", () => {
    const ids = new Set(typed.map((c) => c.id));
    expect([...Object.keys(EXPECTATIONS), ...Object.keys(ARTIST_SONGS_OUTSIDE_TOP_8)].filter((id) => !ids.has(id))).toEqual([]);
  });

  describe.each(typed.map((c) => [c.id, c] as const))("%s", (_, c) => {
    it("every answer counts under its name and each of its other names", () => {
      const wrong = c.answers.flatMap((a) =>
        [a.label, ...(a.aliases ?? [])]
          .filter((name) => guess(c, name) !== a.label)
          .map((name) => `${name} → ${guess(c, name)} (should be ${a.label})`),
      );
      expect(wrong).toEqual([]);
    });

    it("capitals, punctuation and spaces don't matter", () => {
      for (const a of c.answers) {
        expect(guess(c, a.label.toUpperCase()), a.label.toUpperCase()).toBe(a.label);
        expect(guess(c, `  ${a.label.toLowerCase()} `), a.label).toBe(a.label);
        // (Blood types are the exception to punctuation: "O+" and "O−" differ only by it.)
        if (!/[+−]/.test(a.label)) expect(guess(c, `${a.label.toLowerCase()}!!`), a.label).toBe(a.label);
      }
    });

    it("names marked as a different thing don't count", () => {
      for (const a of c.answers) for (const name of a.not ?? []) expect(guess(c, name), name).not.toBe(a.label);
    });

    const expectation = EXPECTATIONS[c.id];
    if (expectation) {
      it.each(Object.entries(expectation.ok))('"%s" counts as %s', (text, label) => {
        expect(
          c.answers.map((a) => a.label),
          "the expectation names an answer that isn't in the category",
        ).toContain(label);
        expect(guess(c, text)).toBe(label);
      });
      it.each(expectation.no)('"%s" is wrong', (text) => {
        expect(guess(c, text)).toBeNull();
      });
    }
  });
});

describe("artist categories", () => {
  const artists = typed.filter(isArtist);

  it("there are some", () => {
    expect(artists.length).toBeGreaterThan(30);
  });

  describe.each(artists.map((c) => [c.id, c] as const))("%s", (_, c) => {
    it('a missing or extra "the" is fine', () => {
      for (const a of c.answers) {
        const words = a.label.toLowerCase().split(" ");
        if (words.length > 1 && words.includes("the")) expect(guess(c, words.filter((w) => w !== "the").join(" ")), a.label).toBe(a.label);
        expect(guess(c, `the ${a.label}`), a.label).toBe(a.label);
      }
    });

    it("one typo is forgiven in titles of 5 letters or more", () => {
      for (const a of c.answers) {
        const letters = a.label.replace(/[^a-z]/gi, "");
        if (letters.length < 5 || /\d/.test(a.label)) continue;
        // Double the last letter of the title's last word ("Umbrellaa").
        const at = a.label.search(/[a-z](?=[^a-z]*$)/i);
        const doubled = a.label.slice(0, at) + a.label[at] + a.label.slice(at);
        expect(guess(c, doubled), doubled).toBe(a.label);
      }
    });

    it("short titles need exact spelling", () => {
      for (const a of c.answers) {
        const letters = a.label.replace(/[^a-z0-9]/gi, "");
        if (letters.length >= 5 || (a.aliases ?? []).length) continue;
        expect(guess(c, `${a.label}x`), `${a.label}x`).toBeNull();
      }
    });

    it.each(ARTIST_SONGS_OUTSIDE_TOP_8[c.id])('"%s" (not in the top 8) is wrong', (song) => {
      expect(guess(c, song)).toBeNull();
    });
  });
});
