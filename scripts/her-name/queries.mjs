// Which women belong to each Her name category, as Wikidata query patterns on ?p (a woman already in the list).
// Used by build.mjs. Keep in step with src/games/her-name/categories.ts.

// Every occupation she has, not just the preferred one: wdt: gives only the preferred statement when one is marked, so
// Rachel Maddow (preferred: journalist) lost presenter. Deprecated statements still don't count.
const job = (o, who = "?p", st = "?job") =>
  `${who} p:P106 ${st} . ${st} ps:P106 ${o} . FILTER NOT EXISTS { ${st} wikibase:rank wikibase:DeprecatedRank }`;
const occ = (...ids) => `${job("?o")} VALUES ?o { ${ids.map((i) => `wd:${i}`).join(" ")} }`;
const born = (from, before) => `?p wdt:P569 ?b . FILTER(YEAR(?b) >= ${from} && YEAR(?b) < ${before})`;
const citizen = (...ids) => `?p wdt:P27 ?c . VALUES ?c { ${ids.map((i) => `wd:${i}`).join(" ")} }`;
/**
 * A country, with the states that came before it: a citizen of the country, or of an earlier state unless she's also
 * from (a citizen of, or born in) a country that state later became instead (colonial Americans weren't British).
 */
const country = (ids, earlier, notFrom = []) => {
  const list = (qs) => qs.map((i) => `wd:${i}`).join(" ");
  const not = notFrom.length
    ? `FILTER NOT EXISTS { { ?p wdt:P27 ?x } UNION { ?p wdt:P19/wdt:P17 ?x } VALUES ?x { ${list(notFrom)} } }`
    : "";
  return `{ ?p wdt:P27 ?c . VALUES ?c { ${list(ids)} } } UNION { ?p wdt:P27 ?e . VALUES ?e { ${list(earlier)} } ${not} }`;
};
const bornOn = (continent) => `?p wdt:P19/wdt:P17/wdt:P30 wd:${continent} .`;
/**
 * Married to someone while he held a position matching `position` (a pattern on ?pos): the marriage and the term
 * overlap, going by their start and end dates where Wikidata gives them. Not ex-wives from before the term (Marla Maples)
 * nor second wives after it.
 */
const marriedInOffice = (position) => `?p p:P26 ?m . ?m ps:P26 ?h . ?h p:P39 ?term . ?term ps:P39 ?pos . ${position}
  OPTIONAL { ?m pq:P580 ?ms } OPTIONAL { ?m pq:P582 ?me } OPTIONAL { ?term pq:P580 ?ts } OPTIONAL { ?term pq:P582 ?te }
  FILTER((!BOUND(?ms) || !BOUND(?te) || ?ms <= ?te) && (!BOUND(?me) || !BOUND(?ts) || ?me >= ?ts))`;

const ACTRESS = ["Q33999", "Q10800557", "Q10798782", "Q2405480", "Q2259451"];
// Singer, singer-songwriter, rapper, songwriter (the pop stars Wikidata also calls composers); then opera, pop, jazz and
// playback singer (Maria Callas, Aaliyah).
const SONGWRITER = ["Q177220", "Q488205", "Q2252262", "Q753110"];
const SINGER = [...SONGWRITER, "Q2865819", "Q60723829", "Q66314404", "Q1755412"];
/** Baron(ess), count(ess), lady, marquess, marchioness, nobile, dame, viscount(ess), Graf, jonkheer. */
const MINOR_TITLES = [
  "Q165503",
  "Q99522812",
  "Q3519259",
  "Q5177051",
  "Q1378024",
  "Q209726",
  "Q98785820",
  "Q3877594",
  "Q901407",
  "Q185902",
  "Q21104416",
  "Q28989",
  "Q1496077",
];

const POLITICIAN = ["Q82955", "Q372436", "Q30185", "Q10547393", "Q4175034"];

export const QUERIES = {
  // Explicit lists, not Wikidata's occupation tree: the tree is too loose (a professor or an autobiographer counts as a
  // scientist, a queen consort as a politician, a nun as an activist).
  politicians: occ(...POLITICIAN), // politician, statesperson, mayor, local politician, legislator
  actresses: occ(...ACTRESS),
  singers: occ(...SINGER),
  "pop-singers": `?p wdt:P136/wdt:P279* wd:Q37073 . ${occ(...SINGER)}`,
  // A novelist, poet or children's writer, or a "writer" with a notable book, story or play: Wikidata calls anyone with a
  // memoir a writer or an author (Jenna Ortega, Aubrey Plaza). Films and TV shows don't count as books, though Wikidata
  // files TV series under literary works.
  writers: `{ ${occ("Q6625963", "Q49757", "Q4853732")} } UNION { ${job("wd:Q36180")} ?p wdt:P800 ?work .
    ?work wdt:P31/wdt:P279* wd:Q7725634 . FILTER NOT EXISTS { ?work wdt:P31/wdt:P279* wd:Q2431196 } }`,
  poets: occ("Q49757"),
  screenwriters: occ("Q28389"),
  // Scientist, physicist, chemist, biologist, mathematician, astronomer, computer scientist, geologist, botanist,
  // zoologist, geneticist, biochemist, primatologist, astrophysicist, ecologist, microbiologist, neuroscientist,
  // statistician, oceanographer, entomologist, meteorologist, paleontologist, physiologist, immunologist, virologist,
  // crystallographer, molecular biologist, pharmacologist.
  scientists: occ(
    ..."Q901 Q169470 Q593644 Q864503 Q170790 Q11063 Q82594 Q520549 Q2374149 Q350979 Q3126128 Q2919046 Q16825962 Q752129".split(" "),
    ..."Q15839134 Q3779582 Q6337803 Q2732142 Q3546255 Q3055126 Q2310145 Q1662561 Q2055046 Q12119633 Q15634281 Q15142825".split(" "),
    ..."Q15839206 Q2114605".split(" "),
  ),
  // Physician, nurse, pathologist, surgeon, psychiatrist, midwife, pediatrician, gynecologist. (Not "university teacher",
  // which put every actress or politician who ever taught a class in here.)
  medicine: occ("Q39631", "Q186360", "Q3368718", "Q774306", "Q211346", "Q185196", "Q1919436", "Q2640827"),
  thinkers: occ("Q4964182", "Q188094", "Q201788", "Q212980", "Q2306091"),
  artists: occ("Q1028181", "Q1281618", "Q33231", "Q644687", "Q483501"),
  "film-directors": occ("Q2526255"),
  journalists: occ("Q1930187"),
  comedians: occ("Q245068", "Q18545066"),
  models: occ("Q4610556", "Q3357567", "Q865851"), // model, fashion model, supermodel
  // Dancer, ballet dancer, ballerina, choreographer (all Wikidata has for Shakira), breakdancer, belly dancer, flamenco
  // dancer, rumbera. Not ice dancers, who are skaters, or strippers.
  dancers: occ("Q5716684", "Q805221", "Q4070300", "Q2490358", "Q767703", "Q47105711", "Q28843882", "Q116143150"),
  // Composers who aren't also singers: Wikidata calls most singer-songwriters composers too, which made this a list
  // of pop stars.
  composers: `${occ("Q36834")} FILTER NOT EXISTS { ${job("?sung", "?p", "?sungJob")} VALUES ?sung { ${SONGWRITER.map((i) => `wd:${i}`).join(" ")} } }`,
  // Any instrument but "voice", which Wikidata gives to nearly every singer (and so to many actresses).
  instrumentalists: "?p wdt:P1303 ?x . FILTER(?x != wd:Q17172850)",
  // Television presenter, announcer, radio personality, presenter; news presenter, talk show host, game show host,
  // sports commentator (Megyn Kelly, Erin Andrews, Vanna White).
  broadcasters: occ("Q947873", "Q1371925", "Q2722764", "Q13590141", "Q270389", "Q18668527", "Q22662561", "Q2986228"),
  // Lawyer, judge; barrister, criminal defense lawyer, public defender (Margaret Thatcher, Mel Robbins).
  law: occ("Q40348", "Q16533", "Q808967", "Q512345", "Q6528049"),
  // Businessperson, entrepreneur; or business executive, CEO, business magnate, general manager (Elizabeth Holmes,
  // Marissa Mayer, Mary Barra), but not a politician who once ran a business (Margaret Thatcher).
  business: `{ ${occ("Q43845", "Q131524")} } UNION { ${occ("Q2961975", "Q484876", "Q1979607", "Q1210069")}
    FILTER NOT EXISTS { ${job("?pol", "?p", "?polJob")} VALUES ?pol { ${POLITICIAN.map((i) => `wd:${i}`).join(" ")} } } }`,
  // Activist, women's rights activist, human rights defender, suffragist, environmentalist, suffragette, political
  // activist, trade unionist, social activist, peace activist, civil rights advocate, feminist, abolitionist, climate
  // activist; LGBTQ rights activist, HIV/AIDS activist, whistleblower (Laverne Cox, Annie Lennox, Frances Haugen).
  activists: occ(
    ..."Q15253558 Q28692502 Q1476215 Q27532437 Q3578589 Q322170 Q11499147 Q15627169 Q8359428 Q16323111".split(" "),
    ..."Q1021386 Q34074720 Q12526417 Q61048378 Q19509201 Q96034777 Q26102".split(" "),
  ),
  // A royal or noble title, but not only a minor one or an honour: a baroness (Margaret Thatcher, Jamie Lee Curtis by
  // marriage), a countess (Ada Lovelace), a lady (Agatha Christie), a dame (Maggie Smith), a viscountess, a marchioness…
  royalty: `?p wdt:P97 ?x . FILTER(?x NOT IN (${MINOR_TITLES.map((i) => `wd:${i}`).join(", ")}))`,
  // A head of state or government, married during his term: not a mayor or a governor (Sonny Bono, Gavin Newsom), and not
  // just "president" (Arthur Miller, of a writers' club).
  "leaders-spouses": marriedInOffice(`?pos wdt:P279* ?k . VALUES ?k { wd:Q48352 wd:Q2285706 }
    FILTER(?pos NOT IN (wd:Q30461, wd:Q48352, wd:Q2285706))
    FILTER NOT EXISTS { ?pos wdt:P279* ?local . VALUES ?local { wd:Q30185 wd:Q132050 } }`),
  // By occupation: every kind of athlete (Wikidata's "sport" field is also filled in for people who just played one,
  // like Agatha Christie). Chess players and cheerleaders (Teri Hatcher) aside.
  athletes: `${job("?o")} ?o wdt:P279* wd:Q2066131 . FILTER(?o NOT IN (wd:Q10873124, wd:Q28971125))`,
  tennis: occ("Q10833314"),
  soccer: occ("Q937857"),
  swimmers: occ("Q10843402"),
  // Athletics competitor, sprinter, middle-distance, long-distance and marathon runner.
  track: occ("Q11513337", "Q4009406", "Q13381753", "Q4439155", "Q13382460"),
  // Football, basketball, volleyball, handball, field hockey, cricket, water polo and ice hockey players.
  "team-sports": occ("Q937857", "Q3665646", "Q15117302", "Q12840545", "Q10843263", "Q12299841", "Q17524364", "Q11774891"),
  // Alpine, cross-country and freestyle skiers, biathletes, figure, speed and short-track speed skaters, ski jumpers and
  // ice hockey players.
  "winter-sports": occ("Q4144610", "Q13382608", "Q18617021", "Q16029547", "Q13219587", "Q10866633", "Q18200514", "Q13382603", "Q11774891"),
  // Gymnasts (artistic and rhythmic) and figure skaters.
  "gymnastics-skating": occ("Q16947675", "Q13381572", "Q24037210", "Q13219587"),
  "born-before-1500": born(-5000, 1500),
  "born-1500-1799": born(1500, 1800),
  "born-1800s": born(1800, 1900),
  "born-1900-1939": born(1900, 1940),
  "born-1940-1969": born(1940, 1970),
  "born-1990-later": born(1990, 2100),
  "died-before-40": "?p wdt:P569 ?b . ?p wdt:P570 ?d . FILTER(YEAR(?d) - YEAR(?b) < 40)",
  "lived-to-90": "?p wdt:P569 ?b . ?p wdt:P570 ?d . FILTER(YEAR(?d) - YEAR(?b) >= 90)",
  american: citizen("Q30"),
  // Countries count the states that came before them too (Wikidata gives Elizabeth I the Kingdom of England, not the UK).
  // England, Scotland, Great Britain, and Great Britain and Ireland; not colonial Americans.
  british: country(["Q145"], ["Q179876", "Q230791", "Q161885", "Q174193"], ["Q30"]),
  // The Kingdom of France, the First Republic, the two Empires, the Bourbon Restoration, the Third Republic.
  french: country(["Q142"], ["Q70972", "Q58296", "Q71084", "Q71092", "Q207162", "Q70802"]),
  // The British Raj and the Dominion of India; not Pakistanis, Bangladeshis or Burmese.
  indian: country(["Q668"], ["Q129286", "Q1775277"], ["Q843", "Q902", "Q836"]),
  // The Empire of Japan; not Koreans or Taiwanese born under it.
  japanese: country(["Q17"], ["Q188712"], ["Q884", "Q423", "Q865"]),
  // Russia and the Soviet Union; the Russian Empire unless she's also from (a citizen of, or born in) a country it ruled
  // that's now its own: Poland (Marie Curie, Rosa Luxemburg), Finland, the Baltics, Ukraine (Golda Meir), Belarus,
  // Moldova, the Caucasus or Central Asia.
  russian: country(
    ["Q159", "Q15180"],
    ["Q34266"],
    ["Q36", "Q33", "Q37", "Q211", "Q191", "Q212", "Q184", "Q217", "Q230", "Q399", "Q227", "Q232", "Q265", "Q813", "Q863", "Q874"],
  ),
  // The German Empire, Weimar, Nazi Germany, East and West Germany, Prussia (kingdom and state), Bavaria, Saxony.
  german: country(["Q183"], ["Q43287", "Q41304", "Q7318", "Q16957", "Q713750", "Q27306", "Q38872", "Q154195", "Q153015"]),
  // South and North Korea; Joseon and the Korean Empire.
  korean: country(["Q884", "Q423"], ["Q28179", "Q28233"]),
  "born-in-africa": bornOn("Q15"),
  "born-in-south-america": bornOn("Q18"),
  "us-first-ladies": marriedInOffice("FILTER(?pos = wd:Q11696)"),
  "oscar-actresses": "?p wdt:P166 ?a . VALUES ?a { wd:Q103618 wd:Q106301 }",
  // Nominated for (or won) Best Actress or Best Supporting Actress.
  "oscar-nominees": "{ ?p wdt:P1411 ?a } UNION { ?p wdt:P166 ?a } VALUES ?a { wd:Q103618 wd:Q106301 }",
  // Any Grammy (Wikidata's records of them are patchy, but the best-known winners are there).
  "grammy-winners": "?p wdt:P166 ?a . ?a wdt:P31?/wdt:P279* wd:Q41254 .",
  // Married at some point to an actor or actress.
  "married-actor": `?p wdt:P26 ?h . ${job("?o", "?h")} VALUES ?o { ${ACTRESS.map((i) => `wd:${i}`).join(" ")} }`,
};
