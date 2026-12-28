// Checks every Slice category's data, and what players can type or pick (see categories.expectations.ts). Each rule
// is one test over every category, listing every category that breaks it. Run with `npm test`.
import { describe, expect, it } from "vitest";
import {
  CATEGORIES,
  MAX_ANSWERS,
  MIN_ANSWERS,
  TOPICS,
  categoryAsPlayed,
  getCategory,
  matchTyped,
  pickCategoryIds,
  type Category,
} from "./categories";
import { EARLIER, RETIRED } from "./retired";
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
const artists = typed.filter(isArtist);

/** Every problem `check` finds in each category, as "id: problem". */
const problems = (categories: Category[], check: (c: Category) => string[]) =>
  categories.flatMap((c) => check(c).map((p) => `${c.id}: ${p}`));

describe("every category", () => {
  it("has a unique id", () => {
    const ids = CATEGORIES.map((c) => c.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  it("has a note of one sentence at most, naming no answer", () => {
    // The note shows while the category is played, so it mustn't give anything away.
    const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const bad = problems(
      CATEGORIES.filter((c) => c.note),
      (c) => {
        const note = c.note!;
        const sentences = note.split(/(?<=[.!?])\s+(?=[A-Z0-9"'])/).length;
        const names = c.answers.flatMap((a) => {
          const option = c.list ? LISTS[c.list].options.find((o) => o.id === a.id) : undefined;
          return [a.label, ...(a.aliases ?? []), ...(option ? [option.name] : [])];
        });
        const lower = note.toLowerCase();
        const named = names.filter(
          (n) => n.length >= 3 && lower.includes(n.toLowerCase()) && new RegExp(`(^|[^\\p{L}])${esc(n)}($|[^\\p{L}])`, "iu").test(note),
        );
        return [...(sentences > 1 ? [`${sentences} sentences`] : []), ...named.map((n) => `names ${n}`)];
      },
    );
    expect(bad).toEqual([]);
  });

  it("has 5 to 8 answers, worth 100 points in total, biggest first", () => {
    const bad = problems(CATEGORIES, (c) => {
      const points = c.answers.map((a) => a.points);
      return [
        c.answers.length < MIN_ANSWERS || c.answers.length > MAX_ANSWERS ? `${c.answers.length} answers` : "",
        points.reduce((sum, p) => sum + p, 0) !== 100 ? `${points.reduce((sum, p) => sum + p, 0)} points` : "",
        new Set(c.answers.map((a) => a.id)).size !== c.answers.length ? "a repeated answer" : "",
        points.some((p) => p < 1) ? "an answer under 1 point" : "",
        // Biggest slice first ("least" categories run the other way: smallest value first).
        points.join() !== [...points].sort((x, y) => y - x).join() ? "not biggest first" : "",
      ].filter(Boolean);
    });
    expect(bad).toEqual([]);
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
  it("have every answer on their list, and wrong answers there too", () => {
    const bad = problems(picked, (c) => {
      const onList = new Set(LISTS[c.list!].options.map((o) => o.id));
      const missing = c.answers.flatMap((a) => [a.id, ...(a.altIds ?? [])]).filter((id) => !onList.has(id));
      // Suggestions come from the list as you type, so a list of only right answers would give them away.
      const tooShort = LISTS[c.list!].options.length <= c.answers.length * 2 ? ["too few wrong answers on the list"] : [];
      return [...missing.map((id) => `${id} isn't on the list`), ...tooShort];
    });
    expect(bad).toEqual([]);
  });

  it("each has expectations written for it, with at least 3 wrong picks", () => {
    const missing = picked.filter((c) => (PICK_EXPECTATIONS[c.id]?.no.length ?? 0) < 3).map((c) => c.id);
    expect(missing, "add these to PICK_EXPECTATIONS in categories.expectations.ts").toEqual([]);
  });

  it("no expectations are left over for categories that don't exist", () => {
    const ids = new Set(picked.map((c) => c.id));
    expect(Object.keys(PICK_EXPECTATIONS).filter((id) => !ids.has(id))).toEqual([]);
  });

  it("count the picks they should, and not the ones they shouldn't", () => {
    const bad = problems(picked, (c) => {
      /** The answer picking this list option (by its name or another name for it) counts as (its label), or null. */
      const pick = (name: string): string | null | undefined => {
        const option = LISTS[c.list!].options.find((o) => o.name === name || o.aliases.includes(name));
        if (!option) return undefined;
        return c.answers.find((a) => a.id === option.id || a.altIds?.includes(option.id))?.label ?? null;
      };
      const { ok, no } = PICK_EXPECTATIONS[c.id] ?? { ok: {}, no: [] };
      return [
        ...Object.entries(ok)
          .filter(([name, label]) => pick(name) !== label)
          .map(([name, label]) => `picking "${name}" → ${pick(name) === undefined ? "not on the list" : pick(name)} (should be ${label})`),
        ...no
          .filter((name) => pick(name) !== null)
          .map((name) => `picking "${name}" → ${pick(name) ?? "not on the list"} (should be wrong)`),
      ];
    });
    expect(bad).toEqual([]);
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

  it("count every answer under its name and each of its other names", () => {
    const bad = problems(typed, (c) =>
      c.answers.flatMap((a) =>
        [a.label, ...(a.aliases ?? [])]
          .filter((name) => guess(c, name) !== a.label)
          .map((name) => `${name} → ${guess(c, name)} (should be ${a.label})`),
      ),
    );
    expect(bad).toEqual([]);
  });

  it("don't mind capitals, punctuation and spaces", () => {
    const bad = problems(typed, (c) =>
      c.answers.flatMap((a) =>
        [
          a.label.toUpperCase(),
          `  ${a.label.toLowerCase()} `,
          // (Blood types are the exception to punctuation: "O+" and "O−" differ only by it.)
          ...(/[+−]/.test(a.label) ? [] : [`${a.label.toLowerCase()}!!`]),
        ]
          .filter((text) => guess(c, text) !== a.label)
          .map((text) => `"${text}" → ${guess(c, text)} (should be ${a.label})`),
      ),
    );
    expect(bad).toEqual([]);
  });

  it("don't count names marked as a different thing", () => {
    const bad = problems(typed, (c) =>
      c.answers.flatMap((a) => (a.not ?? []).filter((name) => guess(c, name) === a.label).map((name) => `"${name}" counts as ${a.label}`)),
    );
    expect(bad).toEqual([]);
  });

  it("count what they should, and not what they shouldn't (categories.expectations.ts)", () => {
    const bad = problems(
      typed.filter((c) => EXPECTATIONS[c.id]),
      (c) => {
        const { ok, no } = EXPECTATIONS[c.id];
        const labels = c.answers.map((a) => a.label);
        return [
          ...Object.entries(ok)
            .filter(([text, label]) => !labels.includes(label) || guess(c, text) !== label)
            .map(([text, label]) =>
              labels.includes(label) ? `"${text}" → ${guess(c, text)} (should be ${label})` : `${label} isn't an answer`,
            ),
          ...no.filter((text) => guess(c, text) !== null).map((text) => `"${text}" → ${guess(c, text)} (should be wrong)`),
        ];
      },
    );
    expect(bad).toEqual([]);
  });
});

describe("artist categories", () => {
  it("there are some", () => {
    expect(artists.length).toBeGreaterThan(30);
  });

  it('take a missing or extra "the", and one typo in titles of 5 letters or more', () => {
    const bad = problems(artists, (c) =>
      c.answers.flatMap((a) => {
        const tries = [`the ${a.label}`];
        const words = a.label.toLowerCase().split(" ");
        if (words.length > 1 && words.includes("the")) tries.push(words.filter((w) => w !== "the").join(" "));
        const letters = a.label.replace(/[^a-z]/gi, "");
        if (letters.length >= 5 && !/\d/.test(a.label)) {
          // Double the last letter of the title's last word ("Umbrellaa").
          const at = a.label.search(/[a-z](?=[^a-z]*$)/i);
          tries.push(a.label.slice(0, at) + a.label[at] + a.label.slice(at));
        }
        return tries.filter((text) => guess(c, text) !== a.label).map((text) => `"${text}" → ${guess(c, text)} (should be ${a.label})`);
      }),
    );
    expect(bad).toEqual([]);
  });

  it("need exact spelling for short titles, and don't count songs outside the top 8", () => {
    const bad = problems(artists, (c) => [
      ...c.answers
        .filter((a) => a.label.replace(/[^a-z0-9]/gi, "").length < 5 && !(a.aliases ?? []).length)
        .filter((a) => guess(c, `${a.label}x`) !== null)
        .map((a) => `"${a.label}x" counts`),
      ...ARTIST_SONGS_OUTSIDE_TOP_8[c.id].filter((song) => guess(c, song) !== null).map((song) => `"${song}" counts (not in the top 8)`),
    ]);
    expect(bad).toEqual([]);
  });
});

describe("retired categories and earlier answers", () => {
  it("keeps retired categories out of new games, but still finds them", () => {
    const live = new Set(CATEGORIES.map((c) => c.id));
    for (const c of RETIRED) {
      expect(live.has(c.id), c.id).toBe(false);
      expect(
        getCategory(c.id)?.answers.reduce((sum, a) => sum + a.points, 0),
        c.id,
      ).toBe(100);
    }
    for (let n = 0; n < 50; n++) for (const id of pickCategoryIds(10)) expect(live.has(id)).toBe(true);
  });

  it("gives a game the answers it was played with", () => {
    for (const e of EARLIER) {
      expect(getCategory(e.id), e.id).toBeDefined();
      const before = categoryAsPlayed(e.id, Date.parse(e.until) - 1)!;
      expect(
        before.answers.map((a) => a.id),
        e.id,
      ).toEqual(e.answers.map((a) => a.id));
      expect(
        before.answers.reduce((sum, a) => sum + a.points, 0),
        e.id,
      ).toBe(100);
      expect(categoryAsPlayed(e.id, Date.parse(e.until) + 1), e.id).toBe(getCategory(e.id));
    }
    expect(categoryAsPlayed("planets", Date.parse("2026-11-20T00:00:00Z"))!.answers.at(-1)!.label).toBe("Mercury");
  });

  it("doesn't put today's date on a past game's answers", () => {
    const before = (id: string) => categoryAsPlayed(id, Date.parse("2026-11-20T00:00:00Z"))!.measure;
    expect(getCategory("nba-career-points")!.measure).toMatch(/, as of .*20\d\d$/);
    expect(before("nba-career-points")).toBe("Career points");
    expect(EARLIER.map((e) => before(e.id)).filter((m) => /\b20\d\d\b/.test(m))).toEqual([]);
  });
});
