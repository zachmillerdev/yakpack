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

/** People to include whatever Wikidata records (often genderfluid or non-binary, but known as women). */
export const INCLUDE = [
  "Q4235", // Miley Cyrus: recorded as genderfluid, no pronouns listed.
  "Q7088045", // Olivia Colman: recorded as non-binary, which looks like a mistake.
];

/** People to leave out although Wikidata records them as women. */
export const EXCLUDE = [
  "Q335397", // Joe Sacco, the cartoonist: recorded as a trans woman, which looks like vandalism.
];
