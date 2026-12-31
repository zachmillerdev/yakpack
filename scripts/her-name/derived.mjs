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

/** Surnames that are (or were) a job, in the spelling that became a name too: Clarke, Shepard, Stewart (a steward). */
const JOBS = new Set(
  `Abbot Abbott Archer Baker Barber Barker Baxter Bishop Boatman Bowman Bowyer Brewer Brewster Butcher Butler Carder
  Carpenter Carter Cartwright Carver Chandler Chaplin Chapman Clark Clarke Clerk Coleman Collier Constable Cook Cooke
  Cooper Currier Cutler Deacon Dean Dexter Doctor Draper Driver Dyer Falconer Farmer Farrier Faulkner Fiddler Fisher
  Fisherman Fletcher Forester Forrester Foster Fowler Fuller Gardener Gardiner Gardner Glazier Glover Goldsmith Granger
  Harper Hawker Hayward Hooper Hunter Joiner Judge King Knight Lorimer Major Marshal Marshall Mason Mercer Merchant
  Miller Milner Miner Minstrel Monk Naylor Nurse Page Paige Painter Palmer Parker Parson Parsons Piper Pitman Player
  Plummer Pope Porter Potter Priest Prior Proctor Queen Ranger Reeve Reeves Rider Roper Ryder Sadler Saddler Sailor
  Sargent Sawyer Schoolcraft Seaman Sergeant Sexton Shearer Shepard Shepherd Shepherd Sheppard Sheriff Sherman Shoemaker
  Singer Skinner Slater Smith Smyth Smythe Spencer Spicer Squire Squires Steward Stewart Stoker Stuart Tailor Tanner
  Taylor Thatcher Tiller Tinker Trapper Tucker Turner Tyler Usher Wainwright Walker Waller Waterman Weaver Webb Webber
  Webster Wheeler Wheelwright Woodman Woodward Workman Wright`.split(/\s+/),
);

/** Countries, US states and cities people know, as they're found in names, with older countries and regions for royals. */
const PLACES = `Africa America Asia Europe Afghanistan Albania Andorra Argentina Armenia Australia Austria Belgium Bolivia
  Bosnia Brazil Britain Bulgaria Cambodia Canada Chad Chile China Colombia Croatia Cuba Cyprus Denmark Ecuador Egypt England
  Estonia Ethiopia Finland France Georgia Germany Ghana Greece Guinea Haiti Holland Hungary Iceland India Indonesia Iran
  Iraq Ireland Israel Italy Jamaica Japan Jordan Kenya Korea Kuwait Laos Latvia Lebanon Liechtenstein Lithuania Luxembourg
  Macedonia Malaysia Mali Malta Mexico Monaco Mongolia Montenegro Morocco Nepal Netherlands Nigeria Norway Pakistan Panama
  Paraguay Peru Philippines Poland Portugal Romania Russia Samoa Scotland Serbia Singapore Slovakia Slovenia Somalia Spain
  Sudan Sweden Switzerland Syria Thailand Tibet Tunisia Turkey Uganda Ukraine Uruguay Venezuela Vietnam Wales Zambia
  Alabama Alaska Arizona Arkansas California Carolina Colorado Connecticut Dakota Delaware Florida Hawaii Idaho Illinois
  Indiana Iowa Kansas Kentucky Louisiana Maine Maryland Massachusetts Michigan Minnesota Mississippi Missouri Montana
  Nebraska Nevada Ohio Oklahoma Oregon Pennsylvania Tennessee Texas Utah Vermont Virginia Washington Wisconsin Wyoming
  Albany Aspen Atlanta Augusta Aurora Austin Baltimore Boston Brooklyn Buffalo Charleston Charlotte Chelsea Cheyenne Chicago
  Cincinnati Cleveland Columbia Columbus Concord Dallas Denver Detroit Dover Harlem Hartford Helena Hollywood Houston
  Jackson Jefferson Jersey Lansing Lincoln Madison Malibu Memphis Miami Milwaukee Montgomery Nashville Olympia Omaha Orlando
  Philadelphia Phoenix Pittsburgh Portland Raleigh Reno Richmond Salem Savannah Seattle Trenton Tulsa
  Adelaide Alexandria Alicante Amsterdam Ankara Antwerp Assisi Athens Avila Babylon Baghdad Bangkok Barcelona Bath Beijing
  Beirut Belfast Berlin Bern Bethlehem Birmingham Bologna Brighton Brisbane Bristol Brussels Bucharest Budapest Cairo Calcutta
  Cambridge Cologne Copenhagen Cordoba Damascus Darwin Delhi Dresden Dubai Dublin Edinburgh Florence Frankfurt Geneva Genoa
  Glasgow Hamburg Hamilton Hanover Havana Helsinki Istanbul Jerusalem Kiev Kingston Kyiv Kyoto Lancaster Leeds Lima Lisbon
  Liverpool London Lourdes Lyon Madrid Malaga Manchester Manila Mantua Marseille Medina Melbourne Milan Modena Montreal
  Moscow Mumbai Munich Naples Nazareth Novgorod Odessa Oslo Ottawa Oxford Padua Palermo Paris Parma Perth Petra Pisa Prague
  Quebec Riga Rome Rotterdam Salzburg Santiago Seoul Shanghai Siena Sofia Sparta Stockholm Sydney Tokyo Toledo Toronto Troy
  Turin Valencia Venice Verona Versailles Victoria Vienna Warsaw Wellington Winchester York Zurich
  Aquitaine Aragon Assyria Austria Baden Bavaria Bohemia Brittany Brunswick Burgundy Castile Catalina Cornwall Devon Essex
  Flanders Hesse Kent León Mecklenburg Navarre Normandy Palestine Persia Provence Prussia Saxony Savoy Sicily Sussex Tuscany
  Württemberg`.split(/\s+/);
const plain = (s) => s.normalize("NFD").replace(/\p{M}/gu, "");
const PLACE_WORDS = new Set(PLACES.map(plain));

/**
 * Katherine as it's spelled around the world, and its short forms, without accents. Not Karen and Karin, which came from it
 * too but are names of their own to nearly everyone, nor names that only look like it (Kato, Kasey).
 */
const KATHERINES = new Set(
  `Katherine Katharine Kathryn Katheryn Kathrine Kathryne Katharyne Katherina Katharina Katarina Katerina Katarine Katerine Katariina
  Catherine Catharine Cathryn Cathrine Catharina Catarina Caterina Caterine Catalina Catrina Catrin Catrinel Catherynne Catriona Caitriona
  Kathleen Cathleen Kathlyn Kathreen Kathellen Kathrin Katrin Katrine Katrina Katri Katriina Katrijn Katarzyna Kateryna Katsiaryna
  Katsyaryna Ekaterina Yekaterina Ekaterine Ekaterini Katalin Katell Kateri Kathe Kathinka Katinka Cathelijn Kathalijne
  Kate Cate Katie Catie Katy Caty Katey Katee Kati Kathy Cathy Kathie Cathie Cathi Kath Cath Kat Cat Katt Kitty Katya Catya Katia Catia Katja
  Katija Katha Kata Katica Katina Katyna Kasia
  Caitlin Kaitlin Kaitlyn Caitlyn Caitlynne Katelyn Katelin Katlyn Katlin Catlin Kaitlan Cait Caity`.split(/\s+/),
);

/** Colors as a whole word, and the ones that count at the start of a longer word too (Goldberg, Redgrave, Roseanne). */
const COLORS = new Set(
  `Amber Auburn Azure Beige Black Blue Bronze Brown Burgundy Cherry Copper Coral Crimson Cyan Ebony Emerald Fuchsia Ginger
  Gold Golden Gray Green Grey Hazel Indigo Ivory Jade Lavender Lilac Magenta Maroon Mauve Olive Orange Peach Pink Plum
  Purple Red Rosa Rose Ruby Rust Saffron Sage Sapphire Scarlet Scarlett Sienna Silver Tan Teal Turquoise Violet White
  Yellow`.split(/\s+/),
);
const COLOR_STARTS = /^(Black|Blue|Brown|Gold|Gray|Green|Grey|Pink|Purple|Red|Rose|Silver|White)/;

/** The US presidents' surnames, first to last ("Buren" is Van Buren). */
const PRESIDENTS = new Set(
  `Washington Adams Jefferson Madison Monroe Jackson Buren Harrison Tyler Polk Taylor Fillmore Pierce Buchanan Lincoln
  Johnson Grant Hayes Garfield Arthur Cleveland McKinley Roosevelt Taft Wilson Harding Coolidge Hoover Truman Eisenhower
  Kennedy Nixon Ford Carter Reagan Bush Clinton Obama Trump Biden`.split(/\s+/),
);

/** First names plenty of American men have too, or that sound like one (Billie, Charli). Generous: a fair guess counts. */
const MENS_NAMES = new Set(
  `Aaron Adrian Alex Ali Andy Angel Archie Arlo Ash Aubrey Austin Avery Barrett Bill Billie Billy Blair Blake Bobbie Bobby
  Brett Brody Brooks Bryce Cameron Carey Carson Carter Cary Casey Charley Charli Charlie Chase Chris Christian Clarence
  Claude Corey Cory Courtney Dakota Dale Dallas Dana Daniel Danny Darcy Darryl Daryl David Devin Devon Dominique Drew
  Dustin Dusty Dylan Eddie Elliot Elliott Ellis Emerson Evan Finley Francis Frankie Gabriel Gale Gene George Georgie Gerry
  Gideon Glen Glenn Hadley Harley Hayden Hunter Jackie Jacky Jaden Jaime Jamie Jay Jerrie Jerry Jesse Jessie Jody Joey
  Johnnie Johnny Jordan Joss Jude Julian Julien Justin Kai Kelly Kendall Kerry Kit Kris Kyle Lee Leigh Lennon Leslie
  Lindsay Lindsey Lionel Logan Loren Lou Marion Marley Mason Max Maxie Mel Merle Micah Michael Mickey Mickie Mikey Mikie
  Miles Morgan Moses Nat Nicky Nico Nikki Noah Noel Ollie Parker Pat Payton Perry Peyton Quinn Randy Ray Reagan Reese Remi
  Remy Rene René Rickie Ricky Riley Robbie Robin Ronnie Rory Rowan Rudy Ryan Sam Sasha Sawyer Scottie Scout Sean Shane
  Shannon Shawn Shay Shea Shelby Sheridan Sid Sidney Skylar Skyler Spencer Stacey Stacy Steve Stevie Syd Sydney Tate Tatum
  Taylor Teddy Terry Theo Toby Tommy Tony Tory Tracey Tracy Trinity Troy Tyler Val Wallis Willie Wyatt`.split(/\s+/),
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
  // The last word, or either side of a hyphen in it.
  "job-surnames": (w) => {
    const ws = words(w.name);
    return (
      ws.length >= 2 &&
      ws
        .at(-1)
        .split("-")
        .some((x) => JOBS.has(x))
    );
  },
  // Any part of her name, a title's too ("Diana, Princess of Wales").
  "place-names": (w) =>
    /New York/.test(w.name) ||
    w.name
      .replace(/\(.*\)$/, "")
      .split(/[\s,-]+/)
      .some((x) => PLACE_WORDS.has(plain(x))),
  "color-names": (w) =>
    w.name
      .replace(/\(.*\)$/, "")
      .split(/[\s,-]+/)
      .some((x) => COLORS.has(x) || COLOR_STARTS.test(x)),
  // The last word, or either side of a hyphen in it.
  "president-surnames": (w) => {
    const ws = words(w.name);
    return (
      ws.length >= 2 &&
      ws
        .at(-1)
        .split("-")
        .some((x) => PRESIDENTS.has(x))
    );
  },
  // Anna, Hannah, Ava: three letters or more, accents aside, and not a title (Madam C. J. Walker, Lil Mama).
  "palindrome-first-names": (w) => {
    const first = plain(words(w.name)[0] ?? "").toLowerCase();
    return /^[a-z]{3,}$/.test(first) && !["madam", "lil"].includes(first) && first === [...first].toReversed().join("");
  },
  "named-jennifer": (w) => words(w.name)[0] === "Jennifer",
  // Either side of a hyphen too (Mary-Kate Olsen).
  "named-katherine": (w) =>
    plain(words(w.name)[0] ?? "")
      .split("-")
      .some((x) => KATHERINES.has(x)),
  // The last word, or either side of a hyphen in it. Mac isn't Mc (Shirley MacLaine), nor is a middle name's (Mary McLeod Bethune).
  "mc-o-surnames": (w) => {
    const ws = words(w.name);
    return (
      ws.length >= 2 &&
      ws
        .at(-1)
        .split("-")
        .some((x) => /^(Mc|O['’])\p{L}/iu.test(x))
    );
  },
  // Not a Korean surname that comes first (Lee Young-ae).
  "mens-names": (w, inCat) => words(w.name).length >= 2 && MENS_NAMES.has(words(w.name)[0]) && !inCat("korean"),
  "word-first-names": (w) => WORD_NAMES.has(words(w.name)[0]) && words(w.name).length >= 2,
};
