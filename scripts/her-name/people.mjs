// Corrections to who's in Her name's list, checked by hand, for when Wikidata's gender records miss someone or are
// wrong. The build counts everyone recorded as female, a trans woman, an intersex (trans) woman or a cisgender woman
// (WOMEN below); these add or remove people by their Wikidata id. Say why for each.

/** Genders on Wikidata (P21) that count as women. */
export const WOMEN = [
  "Q6581072", // female
  "Q1052281", // trans woman
  "Q121307100", // intersex woman
  "Q138806923", // intersex trans woman
  "Q15145779", // cisgender woman
];

/**
 * People to include whatever Wikidata records (often genderfluid or non-binary, but known as women), and however few
 * Wikipedias cover her.
 */
export const INCLUDE = [
  "Q4235", // Miley Cyrus: recorded as genderfluid, no pronouns listed.
  "Q7088045", // Olivia Colman: recorded as non-binary, which looks like a mistake.
  "Q115168879", // Caroline Ellison, of FTX and Alameda Research: in only 8 Wikipedias.
];

/** People to leave out although Wikidata records them as women. */
export const EXCLUDE = [
  "Q335397", // Joe Sacco, the cartoonist: recorded as a trans woman, which looks like vandalism.
];

/**
 * Women to add to or take out of one category (by its id in queries.mjs), where Wikidata is wrong about them or a rule
 * can't tell.
 */
export const CATEGORY_FIXES = {
  french: {
    remove: [
      "Q44077", // Jessica Alba: recorded as a French citizen, which she isn't.
      "Q125106", // Salma Hayek: French by marriage on Wikidata, but known as Mexican-American.
      "Q450429", // Grace Jones: recorded as French, which she isn't.
    ],
  },
  japanese: { remove: ["Q464171"] }, // Leisha Hailey: recorded as Japanese, which she isn't.
  law: { remove: ["Q78473599"] }, // Virginia Giuffre: recorded as a lawyer, which she wasn't.
  // Anne Frank: a "writer" whose diary isn't recorded as a literary work.
  writers: { add: ["Q4583"] },
  // Catherine the Great: born in Stettin (now Szczecin, Poland), so the Russian Empire rule leaves her out.
  russian: { add: ["Q36450"] },
};
