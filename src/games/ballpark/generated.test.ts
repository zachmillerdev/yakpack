// Ballpark's generated questions (generated.ts, formulas.ts) and how a game's questions are picked. Run with `npm test`.
import { describe, expect, it } from "vitest";
import { TEMPLATES, pickQuestionIds, resolveQuestion } from "./generated";
import { PICKERS } from "./pickers";
import { BY_ID, QUESTIONS } from "./questions";
import { scoreGuess } from "./scoring";
import { normalCdf, roundPercent, roundSig } from "./template";

/** A seeded random number generator (mulberry32), so failures can be reproduced. */
function seeded(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const thisYear = new Date().getUTCFullYear();

describe("templates", () => {
  it("have unique prefixes that no fixed question id could be mistaken for", () => {
    const prefixes = TEMPLATES.map((t) => t.prefix);
    expect(new Set(prefixes).size).toBe(prefixes.length);
    for (const p of prefixes) expect(p).toMatch(/^[a-z-]+:$/);
    expect(QUESTIONS.filter((q) => prefixes.some((p) => q.id.startsWith(p))).map((q) => q.id)).toEqual([]);
  });

  it("leave most questions as fixed ones", () => {
    const total = TEMPLATES.reduce((sum, t) => sum + t.share, 0);
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThan(0.25);
  });
});

describe("generated questions", () => {
  // A few hundred random setups of each template, the same every run.
  const all = TEMPLATES.map((t) => {
    const rand = seeded(t.prefix.length * 7919);
    return { prefix: t.prefix, t, setups: [...new Set(Array.from({ length: 300 }, () => t.random(rand)))] };
  });
  const each = (check: (c: (typeof all)[number]) => void) => all.forEach(check);
  it("build a valid question for every random setup", () =>
    each(({ prefix, t, setups }) => {
      for (const setup of setups) {
        const id = `${prefix}${setup}`;
        const q = t.build(setup, id);
        expect(q, id).toBeDefined();
        expect(q!.id).toBe(id);
        expect(q!.prompt, id).toMatch(/[?.]$/);
        expect(Number.isFinite(q!.answer), id).toBe(true);
        expect(q!.answer, id).toBeGreaterThan(0);
        if (q!.unit === "percent") expect(q!.answer, id).toBeLessThan(100);
        if (q!.unit === "year") expect(q!.answer, id).toBeLessThanOrEqual(thisYear);
        expect(q!.answerText.trim(), id).not.toBe("");
        expect(q!.explanation.trim(), id).not.toBe("");
        expect(q!.source.url, id).toMatch(/^https:\/\//);
        expect(scoreGuess(q!.answer, q!.answer, q!.unit), id).toBe(100);
      }
    }));

  it("are found again by their id, as the room server does", () =>
    each(({ prefix, t, setups }) => {
      for (const setup of setups.slice(0, 20)) {
        const id = `${prefix}${setup}`;
        expect(resolveQuestion(id)).toEqual(t.build(setup, id));
      }
    }));

  it("reject setups that don't make sense", () =>
    each(({ prefix, t }) => {
      for (const bad of ["", "abc", "-1", "0", "1.5", "999999999", "1_2_3_4_5"]) {
        const q = t.build(bad, `${prefix}${bad}`);
        // Some setups are valid for some templates (like "1" for a list position); the rest must be refused.
        if (q) expect(Number.isFinite(q.answer)).toBe(true);
      }
      expect(t.build("abc", `${prefix}abc`)).toBeUndefined();
      expect(t.build("", prefix)).toBeUndefined();
    }));

  it("always have a pick that scores well, when answered by picking", () =>
    each(({ prefix, t, setups }) => {
      for (const setup of setups) {
        const q = t.build(setup, `${prefix}${setup}`)!;
        if (!q.pick) continue;
        const picker = PICKERS[q.pick];
        const best = Math.max(
          ...picker.options.map((o) => {
            const v = picker.value(o.id, q.answer);
            return v == null ? 0 : scoreGuess(v, q.answer, q.unit);
          }),
        );
        expect(best, q.id).toBeGreaterThanOrEqual(90);
      }
    }));
});

describe("pickQuestionIds", () => {
  it("gives the number of questions asked for, all different, all real", () => {
    for (let seed = 1; seed <= 200; seed++) {
      for (const count of [5, 10, 15]) {
        const ids = pickQuestionIds(count, seeded(seed));
        expect(ids).toHaveLength(count);
        expect(new Set(ids).size).toBe(count);
        for (const id of ids) expect(resolveQuestion(id), id).toBeDefined();
      }
    }
  });

  it("is the same for the same random numbers", () => {
    expect(pickQuestionIds(10, seeded(42))).toEqual(pickQuestionIds(10, seeded(42)));
  });

  it("is mostly fixed questions, with some generated ones", () => {
    const ids = Array.from({ length: 300 }, (_, i) => pickQuestionIds(10, seeded(i + 1000))).flat();
    const generated = ids.filter((id) => !BY_ID.has(id)).length;
    expect(generated).toBeGreaterThan(0);
    expect(generated / ids.length).toBeLessThan(0.25);
  });
});

describe("resolveQuestion", () => {
  it("finds fixed questions by id", () => {
    for (const q of QUESTIONS.slice(0, 20)) expect(resolveQuestion(q.id)).toBe(q);
  });

  it("returns nothing for unknown ids", () => {
    expect(resolveQuestion("no-such-question")).toBeUndefined();
    expect(resolveQuestion("country-pop:abc")).toBeUndefined();
    expect(resolveQuestion("president:0")).toBeUndefined();
    expect(resolveQuestion("president:999")).toBeUndefined();
  });
});

describe("native speakers", () => {
  it("asks for a number, not a pick", () => {
    const q = resolveQuestion("speakers:italian")!;
    expect(q.prompt).toBe("How many native speakers does Italian have?");
    expect(q.answer).toBe(65e6);
    expect(q.pick).toBeUndefined();
    expect(resolveQuestion("speakers:klingon")).toBeUndefined();
  });

  it("replaced the pick-a-language question, which old games and Dailies can still find", () => {
    expect(TEMPLATES.map((t) => t.prefix)).not.toContain("language:");
    expect(resolveQuestion("language:15")).toMatchObject({ pick: "language", answer: 15e6 });
  });
});

describe("template helpers", () => {
  it("round percentages to whole numbers in the middle and one decimal near the ends", () => {
    expect(roundPercent(47.4)).toBe(47);
    expect(roundPercent(2.34)).toBe(2.3);
    expect(roundPercent(99.62)).toBe(99.6);
    expect(roundPercent(0.38)).toBe(0.4);
  });

  it("round to significant figures", () => {
    expect(roundSig(149_745)).toBe(150_000);
    expect(roundSig(0.01234, 2)).toBeCloseTo(0.012);
    expect(roundSig(0)).toBe(0);
  });

  it("follow the bell curve", () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 6);
    expect(normalCdf(1) - normalCdf(-1)).toBeCloseTo(0.6827, 3);
    expect(normalCdf(2) - normalCdf(-2)).toBeCloseTo(0.9545, 3);
  });
});
