// Which women belong to each Her name category, as Wikidata query patterns on ?p (a woman already in the list).
// Used by build.mjs. Keep in step with src/games/her-name/categories.ts.

const occ = (...ids) => `?p wdt:P106 ?o . VALUES ?o { ${ids.map((i) => `wd:${i}`).join(" ")} }`;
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

const ACTRESS = ["Q33999", "Q10800557", "Q10798782", "Q2405480", "Q2259451"];
const SINGER = ["Q177220", "Q488205", "Q2252262", "Q753110"];
const WRITER = ["Q36180", "Q6625963", "Q49757", "Q4853732", "Q482980"];

export const QUERIES = {
  // Explicit lists, not Wikidata's occupation tree: the tree is too loose (a professor or an autobiographer counts as a
  // scientist, a queen consort as a politician, a nun as an activist).
  politicians: occ("Q82955", "Q372436", "Q30185", "Q10547393", "Q4175034"), // politician, statesperson, mayor, local politician, legislator
  actresses: occ(...ACTRESS),
  singers: occ(...SINGER),
  "pop-singers": `?p wdt:P136/wdt:P279* wd:Q37073 . ${occ(...SINGER)}`,
  writers: occ(...WRITER),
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
  models: occ("Q4610556"),
  dancers: occ("Q5716684", "Q805221"),
  // Composers who aren't also singers: Wikidata calls most singer-songwriters composers too, which made this a list
  // of pop stars.
  composers: `${occ("Q36834")} FILTER NOT EXISTS { ?p wdt:P106 ?sung . VALUES ?sung { ${SINGER.map((i) => `wd:${i}`).join(" ")} } }`,
  // Any instrument but "voice", which Wikidata gives to nearly every singer (and so to many actresses).
  instrumentalists: "?p wdt:P1303 ?x . FILTER(?x != wd:Q17172850)",
  broadcasters: occ("Q947873", "Q1371925", "Q2722764", "Q13590141"),
  law: occ("Q40348", "Q16533"),
  business: occ("Q43845", "Q131524"),
  // Activist, women's rights activist, human rights defender, suffragist, environmentalist, suffragette, political
  // activist, trade unionist, social activist, peace activist, civil rights advocate, feminist, abolitionist, climate
  // activist.
  activists: occ(
    ..."Q15253558 Q28692502 Q1476215 Q27532437 Q3578589 Q322170 Q11499147 Q15627169 Q8359428 Q16323111".split(" "),
    ..."Q1021386 Q34074720 Q12526417 Q61048378".split(" "),
  ),
  royalty: "?p wdt:P97 ?x .",
  "leaders-spouses": "?p wdt:P26 ?h . ?h wdt:P39 ?pos . ?pos wdt:P279* ?k . VALUES ?k { wd:Q48352 wd:Q2285706 }",
  // By occupation: every kind of athlete (Wikidata's "sport" field is also filled in for people who just played one,
  // like Agatha Christie). Chess players aside.
  athletes: "?p wdt:P106 ?o . ?o wdt:P279* wd:Q2066131 . FILTER(?o != wd:Q10873124)",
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
  russian: citizen("Q159", "Q15180", "Q34266"),
  // The German Empire, Weimar, Nazi Germany, East and West Germany, Prussia (kingdom and state), Bavaria, Saxony.
  german: country(["Q183"], ["Q43287", "Q41304", "Q7318", "Q16957", "Q713750", "Q27306", "Q38872", "Q154195", "Q153015"]),
  // South and North Korea; Joseon and the Korean Empire.
  korean: country(["Q884", "Q423"], ["Q28179", "Q28233"]),
  "born-in-africa": bornOn("Q15"),
  "born-in-south-america": bornOn("Q18"),
  "us-first-ladies": "?p wdt:P26 ?h . ?h wdt:P39 wd:Q11696 .",
  "oscar-actresses": "?p wdt:P166 ?a . VALUES ?a { wd:Q103618 wd:Q106301 }",
};
