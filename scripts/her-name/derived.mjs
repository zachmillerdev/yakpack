// Her name categories worked out from the list itself (names, birth and death years, and the Wikidata categories in
// queries.mjs), with no query of their own. Used by build.mjs. Keep in step with src/games/her-name/categories.ts.

/** Words before a first name that aren't one ("Princess Anne", "Queen Latifah" are under A and L). */
const TITLES = new Set([
  "Princess",
  "Queen",
  "Lady",
  "Saint",
  "St.",
  "Empress",
  "Duchess",
  "Countess",
  "Dame",
  "Sister",
  "Mother",
  "Archduchess",
  "Grand",
  "Infanta",
  "Baroness",
  "Marchioness",
  "Mrs.",
  "Miss",
  "Madame",
  "Dr.",
  "Sultana",
  "Begum",
  "Rani",
  "Maharani",
  "Blessed",
]);

/** Her name's words, without a note in brackets, what follows a comma ("…, Duchess of Parma"), or a title first. */
function words(name) {
  let w = name
    .replace(/\s*\(.*\)$/, "")
    .replace(/,.*$/, "")
    .split(/\s+/)
    .filter(Boolean);
  while (w.length > 1 && TITLES.has(w[0])) w = w.slice(1);
  return w;
}

/** A word's first letter, A–Z without accents (É is E), or null for anything else. */
function initial(word) {
  const c = (word ?? "").normalize("NFD").replace(/\p{M}/gu, "").charAt(0).toUpperCase();
  return /^[A-Z]$/.test(c) ? c : null;
}

/** The first-name letters with over 1,000 women each, one category apiece ("letter-m"). */
export const LETTERS = "ABCDEFGHIJKLMNPRSTVY".split("");

/**
 * Each category: whether a woman belongs, given her ({ name, born, died }), whether she's in a Wikidata category (`in`,
 * by its id in queries.mjs) and the year the list is built.
 */
export const DERIVED = {
  "born-1970-1989": (w) => w.born >= 1970 && w.born <= 1989,
  "born-1970s": (w) => w.born >= 1970 && w.born <= 1979,
  "born-1980s": (w) => w.born >= 1980 && w.born <= 1989,
  // No death year and born 80 to 110 years before the build (older ones are almost all missing a death date).
  "alive-over-80": (w, _in, year) => w.died == null && w.born != null && w.born <= year - 80 && w.born >= year - 110,
  "died-2020s": (w) => w.died >= 2020 && w.died <= 2029,
  "one-name": (w) => !/\s/.test(w.name) && /^\p{L}/u.test(w.name),
  "matching-initials": (w) => {
    const ws = words(w.name);
    return ws.length >= 2 && initial(ws[0]) != null && initial(ws[0]) === initial(ws.at(-1));
  },
  ...Object.fromEntries(LETTERS.map((l) => [`letter-${l.toLowerCase()}`, (w) => initial(words(w.name)[0]) === l])),
  "actress-singers": (w, inCat) => inCat("actresses") && inCat("singers"),
  "actress-models": (w, inCat) => inCat("actresses") && inCat("models"),
  "singer-instrumentalists": (w, inCat) => inCat("singers") && inCat("instrumentalists"),
  "british-actresses": (w, inCat) => inCat("actresses") && inCat("british"),
  "american-singers": (w, inCat) => inCat("singers") && inCat("american"),
  "american-athletes": (w, inCat) => inCat("athletes") && inCat("american"),
  "royalty-before-1800": (w, inCat) => inCat("royalty") && w.born != null && w.born < 1800,
};
