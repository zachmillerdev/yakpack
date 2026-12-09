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

/** First names that are also everyday words: flowers, gems, virtues, months, weather and the like. */
const WORD_NAMES = new Set(
  `Rose Grace Hope Joy Faith Ruby Pearl Lily Violet Daisy Iris Ivy Holly Hazel Olive Amber Jade Crystal Summer Autumn
  April May June Dawn Sky Star Bonnie Sunny Honey Candy Ginger Rosemary Heather Poppy Willow Ebony Melody Harmony
  Destiny Charity Patience Prudence Mercy Felicity Liberty Angel Brandy Cherry Penny Diamond Raven Robin Wren Jasmine
  Fern Clementine Blossom Opal Sage Storm River Rain Ocean August Winter Primrose Magnolia Marigold Lavender Saffron
  Sapphire Emerald Coral Misty Bliss Serenity Unity Dolly Kitty Pepper Jewel Precious Hunter January February
  March September October November December Honor Blue Lark Glory Velvet Cookie Bunny Spring Sunshine Clover Aspen Haven
  Verity Sable Brook`.split(/\s+/),
);

/** The first-name letters with over 1,000 women each, one category apiece ("letter-m"). */
export const LETTERS = "ABCDEFGHIJKLMNPRSTVY".split("");

/**
 * Each category: whether a woman belongs, given her ({ name, born, died }), whether she's in a Wikidata category (`in`,
 * by its id in queries.mjs) and the year the list is built.
 */
export const DERIVED = {
  "born-1940-1959": (w) => w.born >= 1940 && w.born <= 1959,
  "born-1960-1979": (w) => w.born >= 1960 && w.born <= 1979,
  "born-1990s": (w) => w.born >= 1990 && w.born <= 1999,
  // Retired, kept so days that used them still work.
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
  // Retired, kept so days that used them still work.
  "actress-models": (w, inCat) => inCat("actresses") && inCat("models"),
  "singer-instrumentalists": (w, inCat) => inCat("singers") && inCat("instrumentalists"),
  "british-actresses": (w, inCat) => inCat("actresses") && inCat("british"),
  "american-singers": (w, inCat) => inCat("singers") && inCat("american"),
  "american-athletes": (w, inCat) => inCat("athletes") && inCat("american"),
  "royalty-before-1800": (w, inCat) => inCat("royalty") && w.born != null && w.born < 1800,
  "actresses-1990-later": (w, inCat) => inCat("actresses") && w.born >= 1990,
  "singers-1990-later": (w, inCat) => inCat("singers") && w.born >= 1990,
  "american-pop-singers": (w, inCat) => inCat("pop-singers") && inCat("american"),
  "american-businesswomen": (w, inCat) => inCat("business") && inCat("american"),
  "american-politicians": (w, inCat) => inCat("politicians") && inCat("american"),
  "models-1990-later": (w, inCat) => inCat("models") && w.born >= 1990,
  "born-2000-later": (w) => w.born >= 2000,
  "born-1950s": (w) => w.born >= 1950 && w.born <= 1959,
  "born-1960s": (w) => w.born >= 1960 && w.born <= 1969,
  "died-2010s": (w) => w.died >= 2010 && w.died <= 2019,
  // Three parts (Sarah Jessica Parker), counting each side of a hyphen (Catherine Zeta-Jones) and small words (Joan of
  // Arc), but not an initial (Summer H. Howell) or a number. Korean given names (Kim Ji-won) don't split at the hyphen.
  "three-names": (w, inCat) => {
    const ws = words(w.name);
    const parts = inCat("korean") ? ws : ws.flatMap((x) => x.split("-"));
    return parts.length === 3 && parts.every((x) => /^\p{L}{2,}/u.test(x) && !x.endsWith(".")) && !/^[IVX]+$/.test(parts[2]);
  },
  // A hyphen in the surname, but not a Korean given name (Kim Ji-won), a royal's house (Charlotte of
  // Mecklenburg-Strelitz) or an Arabic patronymic (bint al-Harith).
  "hyphenated-surnames": (w, inCat) => {
    const ws = words(w.name);
    return ws.length >= 2 && /\p{L}-\p{L}/u.test(ws.at(-1)) && !inCat("korean") && !ws.some((x) => /^(of|bint|binti|ibn)$/i.test(x));
  },
  "word-first-names": (w) => WORD_NAMES.has(words(w.name)[0]) && words(w.name).length >= 2,
};
