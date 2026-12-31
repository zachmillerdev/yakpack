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
  // Well known in the US, but in fewer than 10 Wikipedias (how many in brackets), by English page views (2026-11).
  "Q62079208", // Gypsy-Rose Blanchard (9)
  "Q1025486", // Andrea Yates (8)
  "Q111530464", // Candy Montgomery (8)
  "Q4898763", // Betty Broderick (5)
  "Q3243839", // Diane Downs (9)
  "Q7148277", // Patsy Ramsey (3)
  "Q4118071", // Pamela Smart (7)
  "Q7383105", // Ruth Madoff (3)
  "Q130212725", // Ashley St. Clair (2)
  "Q112957545", // Shivon Zilis (8)
  "Q28086056", // Joanna Gaines (4)
  "Q7306553", // Ree Drummond (4)
  "Q19921046", // Christina Haack (5)
  "Q109977530", // Alex Cooper (7)
  "Q16735271", // Mel Robbins (9)
  "Q7681840", // Tamron Hall (9)
  "Q7030302", // Nicolle Wallace (7)
  "Q7640700", // Sunny Hostin (4)
  "Q4697481", // Ainsley Earhardt (7)
  "Q5563073", // Ginger Zee (7)
  "Q4974067", // Sally Jessy Raphael (8)
  "Q130270364", // Ashley Padilla (9)
  "Q6836854", // Michele Tafoya (6)
  "Q5074412", // Charissa Thompson (5)
  "Q47493349", // Apple Martin (1)
  "Q83750013", // Gianna Bryant (3)
  "Q60633179", // Donda West (6)
  "Q123531419", // Kylie Kelce (3)
  "Q22302412", // Savannah James (2)
  "Q6187470", // Jessica Seinfeld (7)
  "Q23011256", // Phoebe Gates (9)
  "Q6519525", // Leigh Anne Tuohy (8)
  "Q2190766", // Bristol Palin (5)
  "Q62065482", // Olivia Jade (4)
  "Q130282693", // Haliey Welch (6)
  "Q121422393", // Alix Earle (7)
  "Q124800984", // Nara Smith (5)
  "Q6694780", // Luann de Lesseps (8)
  "Q7702149", // Teresa Giudice (9)
  "Q110442394", // Larsa Pippen (6)
  "Q78223744", // Lori Harvey (9)
  "Q59209884", // Jordyn Woods (7)
  "Q117451067", // Riley Gaines (5)
];

/** People to leave out although Wikidata records them as women. */
export const EXCLUDE = [
  "Q335397", // Joe Sacco, the cartoonist: recorded as a trans woman, which looks like vandalism.
];

/** Names to show for women whose article's title isn't only hers. (build.mjs drops "Murder of" and the like itself.) */
export const NAMES = {
  Q16014336: "Marie Van Brittan Brown", // Her article is shared with her husband.
  Q4802174: "Aruna Shanbaug", // "Aruna Shanbaug case".
};

/** Birth years Wikidata has wrong, by id. The categories asked of Wikidata by year (born-…) need a CATEGORY_FIXES too. */
export const BIRTH_YEARS = {
  Q65622109: 1998, // Jane de Leon, a Filipino actress: recorded as born in 1889. https://en.wikipedia.org/wiki/Jane_de_Leon
};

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
  politicians: {
    remove: [
      "Q2190766", // Bristol Palin: Sarah Palin's daughter, never a politician.
      "Q723057", // Kate McKinnon: played politicians on SNL.
      "Q232538", // Patty Duke: president of the Screen Actors Guild, not a politician.
    ],
  },
  // Anne Frank: a "writer" whose diary isn't recorded as a literary work.
  writers: { add: ["Q4583"] },
  // Alice Coltrane: a jazz composer, left out for also being a singer on Wikidata.
  composers: { add: ["Q238243"] },
  // Sade and Tamzin Outhwaite: no citizenship on Wikidata.
  british: { add: ["Q194187", "Q3143235"] },
  // Actresses known for singing in films, with no "singer" on Wikidata: Anne Hathaway, Emma Stone, Emily Blunt, Reese
  // Witherspoon and Rebel Wilson.
  singers: { add: ["Q36301", "Q147077", "Q193517", "Q44063", "Q442897"] },
  // Lady Gaga: A Star Is Born and American Horror Story, but no "actress" on Wikidata.
  actresses: { add: ["Q19848"] },
  // Catherine the Great: born in Stettin (now Szczecin, Poland), so the Russian Empire rule leaves her out.
  russian: { add: ["Q36450"] },
  // Jane de Leon: see BIRTH_YEARS.
  "born-1800s": { remove: ["Q65622109"] },
  "born-1990-later": { add: ["Q65622109"] },
};

/** The same for the lists read from Wikipedia (lists.mjs), by category: women to add (with her article's title) or remove. */
export const LIST_FIXES = {
  // J. K. Rowling wrote the books, and wasn't in the films. Tamara Taylor: Wikidata's mistake.
  "harry-potter": { remove: ["Q34660", "Q236948"] },
  // Belle Delphine: known for selling bathwater; only Wikidata says rapper. María Casado: a journalist.
  rappers: { remove: ["Q65115154", "Q1424420"] },
  // Elizabeth Holmes: on Forbes's list in 2014 and 2015, before Theranos fell apart.
  billionaires: { add: { Q17503525: "Elizabeth Holmes" } },
  // Phyllis George and Catherine Crier: only introduced a show. Fergie, Gwen Stefani and Naomi Judd: listed as their groups.
  halftime: {
    add: { Q180004: "Fergie (singer)", Q483379: "Gwen Stefani", Q3246911: "Naomi Judd" },
    remove: ["Q3901730", "Q5052615"],
  },
  // Vivica A. Fox: Ms. B. Haven in Batman & Robin, but not in the article's list of the cast.
  batman: { add: { Q220396: "Vivica A. Fox" } },
  // In the film Andy, Jim and Pam watch ("Stress Relief"), so not listed as guests.
  "the-office": { add: { Q44077: "Jessica Alba", Q230131: "Cloris Leachman" } },
  // Uncredited, in the office in "USS Callister".
  "black-mirror": { add: { Q76478: "Kirsten Dunst" } },
  // Barbara Jordan and Bella Abzug: a stray vote at a convention. Faith Spotted Eagle: an elector's protest vote.
  "ran-for-president": { remove: ["Q461657", "Q464724", "Q28037026"] },
};
