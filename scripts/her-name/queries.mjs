// Which women belong to each Her name category, as Wikidata query patterns on ?p (a woman already in the list).
// Used by build.mjs. Keep in step with src/games/her-name/categories.ts.

const occ = (...ids) => `?p wdt:P106 ?o . VALUES ?o { ${ids.map((i) => `wd:${i}`).join(" ")} }`;
const occTree = (id) => `?p wdt:P106/wdt:P279* wd:${id} .`;
const born = (from, before) => `?p wdt:P569 ?b . FILTER(YEAR(?b) >= ${from} && YEAR(?b) < ${before})`;
const citizen = (...ids) => `?p wdt:P27 ?c . VALUES ?c { ${ids.map((i) => `wd:${i}`).join(" ")} }`;
const bornOn = (continent) => `?p wdt:P19/wdt:P17/wdt:P30 wd:${continent} .`;
const sport = (...ids) => `?p wdt:P641 ?sp . VALUES ?sp { ${ids.map((i) => `wd:${i}`).join(" ")} }`;

const ACTRESS = ["Q33999", "Q10800557", "Q10798782", "Q2405480", "Q2259451"];
const SINGER = ["Q177220", "Q488205", "Q2252262", "Q753110"];
const WRITER = ["Q36180", "Q6625963", "Q49757", "Q4853732", "Q482980"];

export const QUERIES = {
  politicians: occTree("Q82955"),
  actresses: occ(...ACTRESS),
  singers: occ(...SINGER),
  "pop-singers": `?p wdt:P136/wdt:P279* wd:Q37073 . ${occ(...SINGER)}`,
  writers: occ(...WRITER),
  poets: occ("Q49757"),
  screenwriters: occ("Q28389"),
  scientists: occTree("Q901"),
  medicine: occ("Q39631", "Q186360", "Q1622272", "Q3368718", "Q774306"),
  thinkers: occ("Q4964182", "Q188094", "Q201788", "Q212980", "Q2306091"),
  artists: occ("Q1028181", "Q1281618", "Q33231", "Q644687", "Q483501"),
  "film-directors": occ("Q2526255"),
  journalists: occ("Q1930187"),
  comedians: occ("Q245068", "Q18545066"),
  models: occ("Q4610556"),
  dancers: occ("Q5716684", "Q805221"),
  composers: occ("Q36834"),
  instrumentalists: "?p wdt:P1303 ?x .",
  broadcasters: occ("Q947873", "Q1371925", "Q2722764", "Q13590141"),
  law: occ("Q40348", "Q16533"),
  business: occ("Q43845", "Q131524"),
  activists: occTree("Q15253558"),
  royalty: "?p wdt:P97 ?x .",
  "leaders-spouses": "?p wdt:P26 ?h . ?h wdt:P39 ?pos . ?pos wdt:P279* ?k . VALUES ?k { wd:Q48352 wd:Q2285706 }",
  athletes: "?p wdt:P641 ?x .",
  tennis: occ("Q10833314"),
  soccer: occ("Q937857"),
  swimmers: occ("Q10843402"),
  track: occ("Q11513337"),
  "team-sports": sport("Q2736", "Q5372", "Q1734", "Q8418", "Q5375", "Q41466", "Q5369", "Q41323", "Q7291"),
  "winter-sports": sport("Q38108", "Q7718", "Q4543", "Q215184", "Q177275", "Q1622779", "Q186222", "Q44160"),
  "gymnastics-skating": occ("Q16947675", "Q13381753", "Q13382576", "Q13219587"),
  "born-before-1500": born(-5000, 1500),
  "born-1500-1799": born(1500, 1800),
  "born-1800s": born(1800, 1900),
  "born-1900-1939": born(1900, 1940),
  "born-1940-1969": born(1940, 1970),
  "born-1990-later": born(1990, 2100),
  "died-before-40": "?p wdt:P569 ?b . ?p wdt:P570 ?d . FILTER(YEAR(?d) - YEAR(?b) < 40)",
  "lived-to-90": "?p wdt:P569 ?b . ?p wdt:P570 ?d . FILTER(YEAR(?d) - YEAR(?b) >= 90)",
  american: citizen("Q30"),
  british: citizen("Q145"),
  french: citizen("Q142"),
  indian: citizen("Q668"),
  japanese: citizen("Q17"),
  russian: citizen("Q159", "Q15180", "Q34266"),
  "born-in-africa": bornOn("Q15"),
  "born-in-south-america": bornOn("Q18"),
  "us-first-ladies": "?p wdt:P26 ?h . ?h wdt:P39 wd:Q11696 .",
  "oscar-actresses": "?p wdt:P166 ?a . VALUES ?a { wd:Q103618 wd:Q106301 }",
};
