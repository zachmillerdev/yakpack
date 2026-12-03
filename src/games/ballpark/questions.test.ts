// Checks every fixed Ballpark question's data (questions.ts). Run with `npm test`.
import { describe, expect, it } from "vitest";
import { ALL_QUESTIONS, BY_ID, QUESTION_COUNT, QUESTIONS, type Question } from "./questions";
import { formatValue, isSpotOn, parseGuess, scoreGuess } from "./scoring";

/** Words a prompt must use for its unit, so players know what to type ("in dollars", "in kilometers"). */
const UNIT_WORDS: Partial<Record<Question["unit"], RegExp>> = {
  dollars: /dollars|cents/i,
  km: /kilomet|\bkm\b/i,
  meters: /\bmeters?\b/i,
  minutes: /\bminutes\b/i,
  hours: /\bhours\b/i,
  mph: /\bmph\b|miles per hour/i,
  years: /\byears\b/i,
  times: /\btimes\b/i,
};

const thisYear = new Date().getUTCFullYear();

describe("the question list", () => {
  it("has at least 300 questions, and counts them right", () => {
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(300);
    expect(QUESTION_COUNT).toBe(QUESTIONS.length);
    expect(BY_ID.size).toBe(ALL_QUESTIONS.length);
  });

  it("keeps retired questions findable by id, but out of play", () => {
    const retired = ALL_QUESTIONS.filter((q) => q.retired);
    expect(retired.length).toBeGreaterThan(0);
    for (const q of retired) {
      expect(BY_ID.get(q.id)).toBe(q);
      expect(QUESTIONS).not.toContain(q);
    }
  });

  it("has unique ids, in lowercase-with-dashes", () => {
    const ids = ALL_QUESTIONS.map((q) => q.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    expect(ids.filter((id) => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id))).toEqual([]);
  });

  it("has no repeated prompts", () => {
    const prompts = QUESTIONS.map((q) => q.prompt.toLowerCase());
    expect(prompts.filter((p, i) => prompts.indexOf(p) !== i)).toEqual([]);
  });
});

/**
 * Every question `check` fails, as "id: what's wrong". A check fails by throwing (a failed expect), so each rule can
 * be written as for one question.
 */
const failing = (check: (q: Question) => void) =>
  QUESTIONS.flatMap((q) => {
    try {
      check(q);
      return [];
    } catch (err) {
      return [`${q.id}: ${(err as Error).message.split("\n")[0]}`];
    }
  });

describe("every question", () => {
  it("has a prompt, an answer as shown, an explanation and a source", () => {
    const bad = failing((q) => {
      expect(q.prompt).toMatch(/[?.]$/);
      expect(q.answerText.trim()).not.toBe("");
      expect(q.explanation.trim().length).toBeGreaterThan(20);
      expect(q.source.label.trim()).not.toBe("");
      expect(q.source.url).toMatch(/^https:\/\/\S+$/);
    });
    expect(bad).toEqual([]);
  });

  it("has an answer that makes sense for its unit", () => {
    const bad = failing((q) => {
      expect(Number.isFinite(q.answer)).toBe(true);
      expect(q.answer).toBeGreaterThan(0);
      if (q.unit === "percent") expect(q.answer).toBeLessThan(100);
      if (q.unit === "year") {
        expect(Number.isInteger(q.answer)).toBe(true);
        expect(q.answer).toBeLessThanOrEqual(thisYear);
      }
      if (q.unit === "ordinal") expect(Number.isInteger(q.answer)).toBe(true);
    });
    expect(bad).toEqual([]);
  });

  it("shows the answer it scores against, so typing the answer as shown scores 100", () => {
    const bad = failing((q) => {
      // Only for an answer shown as one number ("About 0.54%", "$20.6 million"), not a range, a fraction or a time.
      const text = q.answerText.split("(")[0];
      if ((text.match(/\d[\d,.]*/g) ?? []).length !== 1 || /[¼½¾⅓⅔]/.test(text)) return;
      const shown = parseGuess(
        text
          .replace(/^(about|around|roughly|over|under|almost|nearly)\s+/i, "")
          .match(/^\$?[\d.,]+(\s*(thousand|million|billion|trillion)\b)?/i)?.[0] ?? "",
      );
      if (shown == null) return;
      expect(isSpotOn(shown, q.answer, q.unit), `${q.answerText} for ${q.answer}`).toBe(true);
    });
    expect(bad).toEqual([]);
  });

  it("has a sensible spread, if any: stricter than normal, and not for years or places in a sequence", () => {
    const bad = failing((q) => {
      if (q.spread == null) return;
      expect(q.spread).toBeGreaterThan(1);
      expect(q.spread).toBeLessThan(2);
      expect(["year", "ordinal"]).not.toContain(q.unit);
    });
    expect(bad).toEqual([]);
  });

  it("has a count label if, and only if, it's a count", () => {
    expect(failing((q) => expect(!!q.countLabel?.trim()).toBe(q.unit === "count"))).toEqual([]);
  });

  it("says its unit in the prompt", () => {
    // Percent, count, year and ordinal questions show the unit by the guess box instead.
    const bad = failing((q) => expect(UNIT_WORDS[q.unit]?.test(q.prompt) ?? true, `"${q.prompt}" should say ${q.unit}`).toBe(true));
    expect(bad).toEqual([]);
  });

  it("scores 100 for its own answer, and less for a guess twice as big", () => {
    const bad = failing((q) => {
      expect(scoreGuess(q.answer, q.answer, q.unit, q.spread)).toBe(100);
      if (q.unit !== "year" && q.unit !== "ordinal") expect(scoreGuess(q.answer * 2, q.answer, q.unit, q.spread)).toBeLessThan(100);
    });
    expect(bad).toEqual([]);
  });

  it("scores near-perfect when the player types the answer the way the game shows numbers", () => {
    const bad = failing((q) => {
      // formatValue rounds to 3 significant figures, so allow a little off. Percentages are typed in full, since near
      // 0% or 100% a rounded one ("99.9%" for 99.86%) is a real miss.
      const typed = q.unit === "percent" ? `${q.answer}%` : formatValue(q.answer, q.unit);
      const guess = parseGuess(typed);
      expect(guess, typed).not.toBeNull();
      expect(scoreGuess(guess!, q.answer, q.unit, q.spread)).toBeGreaterThanOrEqual(95);
    });
    expect(bad).toEqual([]);
  });
});
