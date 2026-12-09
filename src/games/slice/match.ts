// Matching typed answers, for categories without a pick list. Lenient about capitals, accents, punctuation,
// spacing, a missing or extra "the", "u" for "you" and small typos, but never suggests anything (that would give
// answers away).
// Shared by the browser and the room server: keep it free of browser-only code.

/**
 * "The Burj Khalifa!" → "burj khalifa". Also "Mt" → "mount", and company suffixes like "Inc." are dropped. A blood
 * type keeps its sign, which would otherwise be stripped with the punctuation: "O-" → "o negative".
 */
export function normalizeText(s: string): string {
  const blood = s.trim().match(/^(ab|a|b|o)\s*([+\-−])$/i);
  if (blood) return `${blood[1].toLowerCase()} ${blood[2] === "+" ? "positive" : "negative"}`;
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/^the /, "")
    .replace(/\bmt\b/g, "mount")
    .replace(/\bu\b/g, "you")
    .replace(/ (inc|corp|corporation|co|company|llc|plc|ltd)$/, "");
}

/**
 * Roman numerals as numbers ("Rocky II" → "rocky 2"), so either way of writing one counts. Only real numerals up to
 * 39 ("viv" isn't one), and a lone "i" only as the last word ("Elizabeth I"): anywhere else it's the word "I"
 * ("That's What I Like").
 */
const ROMAN = /^(?=[ivx])x{0,3}(ix|iv|v?i{0,3})$/;
const ROMAN_DIGITS: Record<string, number> = { i: 1, v: 5, x: 10 };
function romanValue(w: string): number {
  let total = 0;
  for (let k = 0; k < w.length; k++) {
    const value = ROMAN_DIGITS[w[k]];
    total += value < (ROMAN_DIGITS[w[k + 1]] ?? 0) ? -value : value;
  }
  return total;
}
const arabic = (words: string[]) =>
  words.map((w, k) => (ROMAN.test(w) && (w !== "i" || (k > 0 && k === words.length - 1)) ? String(romanValue(w)) : w));

/** The same, with no spaces at all, so "spider man" and "spiderman" compare equal (and "II" and "2"). */
export const compactText = (s: string) => arabic(normalizeText(s).split(" ")).join("");

/**
 * The words of a name as they're compared: normalized, and without any "the", so "Love Way You Lie" is "Love the
 * Way You Lie" (a missing "the" is three letters, too many to forgive as a typo). A name that's nothing but "the"
 * keeps its words.
 */
function wordsWithoutThe(s: string): string[] {
  const words = normalizeText(s).split(" ").filter(Boolean);
  const kept = words.filter((w) => w !== "the");
  return arabic(kept.length ? kept : words);
}
const plainWords = (s: string) => arabic(normalizeText(s).split(" ").filter(Boolean));

/** Edit distance where swapping two neighboring letters counts as one mistake ("Mcihigan"). */
function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** How many mistakes a name of this length can have: none for short names, 1 for medium, 2 for long. */
const allowedMistakes = (length: number) => (length < 5 ? 0 : length < 9 ? 1 : 2);

/** Words too generic to identify an answer by themselves ("Lake", "River"). */
const GENERIC = new Set([
  "lake",
  "river",
  "sea",
  "mount",
  "mountain",
  "city",
  "airport",
  "international",
  "national",
  "park",
  "tour",
  "inc",
  "group",
  "company",
  "county",
  "stadium",
  "island",
  "islands",
  "desert",
  "empire",
  "dynasty",
  "caliphate",
  "state",
  "states",
  "united",
  "new",
  "great",
  "south",
  "north",
  "west",
  "east",
  "movie",
  "show",
  "game",
]);

/**
 * Generic words that still tell things apart at the end of a name, so they aren't left off: Ohio State isn't Ohio
 * University, Jerry West isn't Jerry, and Jurassic Park isn't every Jurassic film.
 */
const NAMING = new Set(["state", "states", "united", "new", "great", "south", "north", "west", "east", "park"]);

export interface Matchable {
  label: string;
  /** Other accepted names. */
  aliases?: string[];
  /**
   * Names that are NOT this answer, though the matching would otherwise take them for it: a different thing with
   * nearly the same name ("The Fast and the Furious", the 2001 film, isn't 2009's "Fast & Furious").
   */
  not?: string[];
}

/**
 * "Samuel L. Jackson" → "samuel jackson", "Robert Downey Jr." → "robert downey": initials and Jr./Sr. dropped.
 * Numbers stay, including single-letter Roman numerals ("Elizabeth I", "Grand Theft Auto V").
 */
function loose(name: string): string {
  return normalizeText(name)
    .split(" ")
    .filter((w) => (w.length > 1 || /^[0-9ivx]$/.test(w)) && w !== "jr" && w !== "sr")
    .join(" ");
}

/** The numbers in a name ("GTA IV" → "4"), which have to match exactly even when typos are forgiven. */
const numbersIn = (s: string) =>
  arabic(normalizeText(s).split(" "))
    .filter((w) => /^\d+$/.test(w))
    .join(" ");

/** One way of writing an answer: the text to compare (no spaces) and the numbers in it. */
interface Form {
  index: number;
  text: string;
  numbers: string;
}

/**
 * The shortened names that can stand for an answer: its last word, or its last few words ("Jabbar", "Abdul-Jabbar"
 * for Kareem Abdul-Jabbar; "Superior" for Lake Superior), or its name without a generic word at the end ("South China"
 * for South China Sea). Only ones that belong to a single answer, aren't too short,
 * and aren't a generic word on their own.
 */
function shortcutForms(answers: Matchable[], full: Form[], wordsOf: (s: string) => string[]): Form[] {
  const fullTexts = new Set(full.map((f) => f.text));
  const byText = new Map<string, Set<number>>();
  answers.forEach((a, index) => {
    for (const name of new Set([normalizeText(a.label), loose(a.label)])) {
      const words = wordsOf(name);
      // Without generic words at the end, which the category already says ("South China" for South China Sea).
      let end = words.length;
      while (end > 1 && GENERIC.has(words[end - 1]) && !NAMING.has(words[end - 1])) end--;
      const head = words.slice(0, end);
      if (end < words.length && head.join("").length >= 4 && !head.every((w) => GENERIC.has(w))) {
        const text = head.join("");
        if (!byText.has(text)) byText.set(text, new Set());
        byText.get(text)!.add(index);
      }
      for (let k = 1; k < words.length; k++) {
        const tail = words.slice(k);
        const text = tail.join("");
        // Not a tail that starts with an initial ("L. Jackson"): one typo from "Jackson", which may be someone else.
        if (tail.length > 1 && tail[0].length === 1 && !/\d/.test(tail[0])) continue;
        if (text.length < 4 || (tail.length === 1 && GENERIC.has(tail[0])) || tail.every((w) => GENERIC.has(w))) continue;
        if (!byText.has(text)) byText.set(text, new Set());
        byText.get(text)!.add(index);
      }
    }
  });
  const forms: Form[] = [];
  for (const [text, owners] of byText) {
    // Shared by two answers ("Jackson" for Michael and Samuel L. Jackson), or the full name of another answer:
    // not a shortcut.
    if (owners.size !== 1 || fullTexts.has(text)) continue;
    const index = [...owners][0];
    forms.push({ index, text, numbers: numbersIn(text) });
  }
  return forms;
}

/** The answer an exact form points to, or null. */
function exactMatch(typed: string, forms: Form[]): number | null {
  const hits = new Set(forms.filter((f) => f.text === typed).map((f) => f.index));
  return hits.size === 1 ? [...hits][0] : null;
}

/** The answer within a few typos of the typed text, if exactly one is closest, or null. Numbers must match. */
function typoMatch(typed: string, typedNumbers: string, forms: Form[], maxMistakes = Infinity): number | null {
  let best: { index: number; distance: number } | null = null;
  let tie = false;
  for (const form of forms) {
    if (form.numbers !== typedNumbers) continue;
    const distance = editDistance(typed, form.text);
    if (distance > Math.min(maxMistakes, allowedMistakes(form.text.length))) continue;
    if (!best || distance < best.distance) {
      best = { index: form.index, distance };
      tie = false;
    } else if (distance === best.distance && best.index !== form.index) {
      tie = true;
    }
  }
  return best && !tie ? best.index : null;
}

/**
 * Which answer (index) the typed text means, or null. Every answer can be written as its name, any alias, or its
 * name without initials and "Jr." ("Samuel Jackson"). Tries, in order:
 *   1. an exact match on any of those;
 *   2. unless `shortcuts` is false, the last word or last few words of exactly one answer ("Bonds" for Barry Bonds,
 *      "Abdul-Jabbar" or "Jabbar" for Kareem Abdul-Jabbar, "Superior" for Lake Superior);
 *   3. a full name with a few typos, if only one answer is that close;
 *   4. a long shortcut (7+ letters) with one typo ("Chamberlin"), but not a shorter or longer version of it, which is
 *      too often a different name ("William" isn't John Williams, "Johnson" isn't Johansson).
 * With `typos` false, only exact names count (for first names, where "Sophie" and "Sophia" are different names).
 */
export function matchAnswer(text: string, answers: Matchable[], shortcuts = true, typos = true): number | null {
  // An answer can't be matched by one of its `not` names: it sits out this guess.
  const typed = compactText(text);
  const open = answers.map((a) => (a.not?.some((n) => compactText(n) === typed) ? { label: "" } : a));
  // As typed first; then, if that finds nothing, with every "the" left out of both the guess and the answers.
  return matchWith(plainWords, text, open, shortcuts, typos) ?? matchWith(wordsWithoutThe, text, open, shortcuts, typos);
}

function matchWith(
  wordsOf: (s: string) => string[],
  text: string,
  answers: Matchable[],
  shortcuts: boolean,
  typos: boolean,
): number | null {
  const typed = wordsOf(text).join("");
  if (!typed) return null;
  const typedNumbers = numbersIn(text);

  const names = answers.map((a) => [...new Set([a.label, ...(a.aliases ?? []), loose(a.label)])]);
  const full: Form[] = names.flatMap((list, index) =>
    list.map((name) => ({ index, text: wordsOf(name).join(""), numbers: numbersIn(name) })),
  );
  const exactFull = exactMatch(typed, full);
  if (exactFull != null) return exactFull;

  const short = shortcuts ? shortcutForms(answers, full, wordsOf) : [];
  const exactShort = exactMatch(typed, short);
  if (exactShort != null) return exactShort;
  if (!typos) return null;

  // A name with whole words missing off the end isn't a typo: "Mario Kart" isn't Mario Kart DS.
  const words = wordsOf(text).join(" ");
  const cutShort = new Set(
    names.flatMap((list, index) => (list.some((name) => wordsOf(name).join(" ").startsWith(`${words} `)) ? [index] : [])),
  );
  return (
    typoMatch(
      typed,
      typedNumbers,
      full.filter((f) => !cutShort.has(f.index)),
    ) ??
    typoMatch(
      typed,
      typedNumbers,
      short.filter((f) => f.text.length >= 7 && !f.text.startsWith(typed) && !typed.startsWith(f.text)),
      1,
    )
  );
}
