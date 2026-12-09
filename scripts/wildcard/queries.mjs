// Wikidata queries for Wildcard's data build (build.mjs), run on QLever as tab-separated tables. Each one's result is
// cached under its name in scripts/wildcard/.cache.

const ANIMAL = "?t wdt:P171+ wd:Q729 ."; // Below Animalia in the tree of life.
const EN = (v = "?t") => `?a schema:about ${v} ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?title .`;
const POPULAR = "?t wikibase:sitelinks ?s . FILTER(?s >= 5)"; // Covered by at least 5 Wikipedias.

// Breeds (Wikidata "X breed" classes), with the animal each one counts as. Pigeon and rabbit breeds count as the
// domestic forms; build.mjs falls back to the second title if the first has no article.
export const BREEDS = {
  Q39367: ["Dog"],
  // Dogs Wikidata files outside "dog breed": varieties (Pomeranian) and crossbreeds (Labradoodle, Maltipoo).
  Q15852455: ["Dog"],
  Q38547: ["Dog"],
  Q7228510: ["Dog"],
  Q1160573: ["Horse"],
  Q43577: ["Cat"],
  Q12045585: ["Cattle"],
  Q15304943: ["Chicken"],
  Q15622363: ["Sheep"],
  Q15622387: ["Goat"],
  Q15623573: ["Domestic pigeon", "Rock dove"],
  Q18786396: ["Pig"],
  Q12045584: ["Domestic rabbit", "Rabbit"],
};

// The groups categories are made from (categories.mjs), by Wikidata item. Every taxon below one, with an English
// article, however few languages cover it (so the Latin-named long tail is in).
export const GROUPS = {
  Vertebrata: "Q25241",
  Mammalia: "Q7377",
  Aves: "Q5113",
  Reptilia: "Q10811",
  Amphibia: "Q10908",
  Actinopterygii: "Q127282",
  Chondrichthyes: "Q25371",
  Insecta: "Q1390",
  Arachnida: "Q1358",
  Araneae: "Q1357",
  Crustacea: "Q25364",
  Mollusca: "Q25326",
  Cephalopoda: "Q128257",
  Rodentia: "Q10850",
  Primates: "Q7380",
  Cercopithecidae: "Q182968",
  Platyrrhini: "Q237157",
  Hominoidea: "Q102470",
  Homo: "Q171283",
  Carnivora: "Q25306",
  Canidae: "Q25324",
  Felidae: "Q25265",
  Ursidae: "Q11788",
  Mustelidae: "Q25437",
  Pinnipedia: "Q30263",
  Cetacea: "Q160",
  Artiodactyla: "Q25329",
  Perissodactyla: "Q25374",
  Bovidae: "Q25497",
  Cervidae: "Q23390",
  Chiroptera: "Q28425",
  Sciuridae: "Q9482",
  Lagomorpha: "Q25401",
  Squamata: "Q122422",
  Serpentes: "Q2102",
  Ophidia: "Q16986904", // A second snake item; some snakes hang off this one instead.
  Testudines: "Q223044",
  Crocodilia: "Q25363",
  Anura: "Q53636",
  Caudata: "Q53663",
  Selachimorpha: "Q7372",
  Batomorphi: "Q6495741",
  Salmonidae: "Q184238",
  Scombridae: "Q215185",
  Passeri: "Q194240",
  Passeriformes: "Q25341",
  Psittaciformes: "Q31431",
  Accipitriformes: "Q21736",
  Falconiformes: "Q25370",
  Strigiformes: "Q25222",
  Cathartidae: "Q184858",
  Anatidae: "Q7556",
  Galliformes: "Q21659",
  Columbidae: "Q10856",
  Corvidae: "Q25565",
  Charadriiformes: "Q25978",
  Ardeidae: "Q18789",
  Sphenisciformes: "Q12198609",
  Lepidoptera: "Q28319",
  Coleoptera: "Q22671",
  Hymenoptera: "Q22651",
  Dinosauria: "Q430",
  Pterosauria: "Q179204",
  Ichthyosauria: "Q194515",
  Plesiosauria: "Q269195",
};

export const QUERIES = {
  // The main list: every animal taxon covered by 5+ Wikipedias, English included. [item, languages, title, Latin
  // name, rank] (a taxon with two Latin names or ranks gets a row for each).
  taxa: `SELECT ?t ?s ?title ?sci ?rank WHERE { ${ANIMAL} ${POPULAR} ${EN()}
    OPTIONAL { ?t wdt:P225 ?sci } OPTIONAL { ?t wdt:P105 ?r . ?r rdfs:label ?rank . FILTER(LANG(?rank) = "en") } }`,
  // Every Latin name of every animal with an English article (to tell Latin titles and names from English ones).
  latin: `SELECT ?t ?sci WHERE { ${ANIMAL} ?t wdt:P225 ?sci . ?a schema:about ?t ; schema:isPartOf <https://en.wikipedia.org/> . }`,
  // Known only from fossils (however few languages cover them, since the group lists include those too).
  fossils: `SELECT ?t ?v WHERE { ${ANIMAL} ?t wdt:P31 ?v . VALUES ?v { wd:Q23038290 } }`,
  // IUCN status.
  status: `SELECT ?t ?v WHERE { ${ANIMAL} ${POPULAR} ?t wdt:P141 ?v . }`,
  // GBIF's id for each taxon, for its sightings by country.
  gbifIds: `SELECT ?t ?g WHERE { ${ANIMAL} ?t wdt:P846 ?g . ?a schema:about ?t ; schema:isPartOf <https://en.wikipedia.org/> . }`,
  // Subspecies, with the species above them (Bengal tiger → Tiger): they score as the species.
  subspecies: `SELECT ?t ?p WHERE { ${ANIMAL} ?t wdt:P105 wd:Q68947 ; wdt:P171 ?p . ${EN()}
    ?pa schema:about ?p ; schema:isPartOf <https://en.wikipedia.org/> . }`,
  // Each taxon's parent in the tree (Gorilla → Homininae), for groups to take their species' traits.
  parents: `SELECT ?t ?p WHERE { ${ANIMAL} ?t wdt:P171 ?p . ?a schema:about ?t ; schema:isPartOf <https://en.wikipedia.org/> . }`,
  // Wikidata's "common name" items (Eagle, Crab, Seal): candidates for group words.
  commonNames: `SELECT ?t ?title WHERE { ?t wdt:P31 wd:Q55983715 . ${EN()} }`,
  breeds: `SELECT ?t ?kind ?title WHERE { VALUES ?kind { ${Object.keys(BREEDS)
    .map((q) => `wd:${q}`)
    .join(" ")} } ?t wdt:P31 ?kind . ${EN()} }`,
  // Other English names (animals, common-name items and breeds).
  altLabels: `SELECT ?t ?l WHERE { { ${ANIMAL} } UNION { ?t wdt:P31 wd:Q55983715 } UNION { ?t wdt:P31 ?k . VALUES ?k { ${Object.keys(BREEDS)
    .map((q) => `wd:${q}`)
    .join(" ")} } } ?a schema:about ?t ; schema:isPartOf <https://en.wikipedia.org/> . ?t skos:altLabel ?l . FILTER(LANG(?l) = "en") }`,
  // Each country's continent, by ISO code (Russia is in both Europe and Asia).
  continents: `SELECT ?iso ?cl WHERE { ?c wdt:P297 ?iso ; wdt:P30 ?k . ?k rdfs:label ?cl . FILTER(LANG(?cl) = "en") }`,
};

// Everything below one group.
export const groupQuery = (q) => `SELECT ?t ?title WHERE { ?t wdt:P171* wd:${q} . ${EN()} }`;
