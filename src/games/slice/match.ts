// Matching typed answers, for categories without a pick list. Lenient about capitals, accents, punctuation,
// spacing, a leading "the" and small typos, but never suggests anything (that would give answers away).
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
    .replace(/ (inc|corp|corporation|co|company|llc|plc|ltd)$/, "");
}

/** The same, with no spaces at all, so "spider man" and "spiderman" compare equal. */
export const compactText = (s: string) => normalizeText(s).replace(/ /g, "");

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
const GENERIC = new Set(["lake", "river", "sea", "mount", "mountain", "city", "airport", "international", "national", "park", "tour", "inc", "group", "company"]);

export interface Matchable {
  label: string;
  /** Other accepted names. */
  aliases?: string[];
}

/**
 * Which answer (index) the typed text means, or null. Tries, in order: an exact match on any accepted name; a
 * match with a few typos, if only one answer is that close; and, unless `shortcuts` is false, a single word that
 * is the last word of exactly one answer ("Bonds" for Barry Bonds, "Superior" for Lake Superior). With `typos`
 * false, only exact names count (for first names, where "Sophie" and "Sophia" are different names).
 */
export function matchAnswer(text: string, answers: Matchable[], shortcuts = true, typos = true): number | null {
  const typed = compactText(text);
  if (!typed) return null;
  const forms = answers.map((a) => [a.label, ...(a.aliases ?? [])].map(compactText));

  const exact = forms.findIndex((f) => f.includes(typed));
  if (exact >= 0) return exact;
  if (!typos) return null;

  // Typos are forgiven, but a different number isn't: "GTA IV" is not "GTA V", and "Red Dead Redemption" is not
  // "Red Dead Redemption 2".
  const numbers = (s: string) => normalizeText(s).split(" ").filter((w) => /^(\d+|[ivx]+)$/.test(w)).join(" ");
  const typedNumbers = numbers(text);
  const rawForms = answers.map((a) => [a.label, ...(a.aliases ?? [])]);

  let best: { index: number; distance: number } | null = null;
  let tie = false;
  forms.forEach((f, index) => {
    for (const [k, form] of f.entries()) {
      if (numbers(rawForms[index][k]) !== typedNumbers) continue;
      const distance = editDistance(typed, form);
      if (distance > allowedMistakes(form.length)) continue;
      if (!best || distance < best.distance) {
        best = { index, distance };
        tie = false;
      } else if (distance === best.distance && best.index !== index) {
        tie = true;
      }
    }
  });
  if (best && !tie) return (best as { index: number }).index;

  const words = normalizeText(text).split(" ");
  if (shortcuts && words.length === 1 && typed.length >= 4 && !GENERIC.has(typed)) {
    const hits = answers.map((a, i) => (normalizeText(a.label).split(" ").at(-1) === typed ? i : -1)).filter((i) => i >= 0);
    if (hits.length === 1) return hits[0];
  }
  return null;
}
