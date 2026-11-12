// Ballpark questions. Shared by the browser and the room server.
// Keep this file free of browser-only code: the Worker imports it too.
import type { PickKind } from "./pickers";

/** What kind of number the answer is. Decides how the guess box looks and how closeness is scored. */
export type Unit = "percent" | "dollars" | "count" | "times" | "km" | "years" | "meters" | "minutes" | "hours" | "mph" | "year" | "ordinal";

/** The kind of intuition the question tests. Shown as a tag after the answer is revealed. */
export type Kind = "Bell curve" | "Skewed" | "Everyday stats" | "Compounding" | "Exponential" | "History" | "Conversion" | "Sports" | "Movies & music" | "World records" | "Cost of things";

export interface Question {
  /** Stable id. Don't change it once published. */
  id: string;
  kind: Kind;
  prompt: string;
  unit: Unit;
  /** Optional word shown after the guess box for counts, like "words" or "counties". */
  countLabel?: string;
  /** Set when players answer by picking from a list instead of typing a number (see pickers.ts). */
  pick?: PickKind;
  /** The answer used for scoring. */
  answer: number;
  /** How the answer is shown to players, e.g. "About 2%". */
  answerText: string;
  /** Why the answer is what it is. */
  explanation: string;
  source: { label: string; url: string };
}

export const QUESTIONS: Question[] = [
  // ── Your original three ──────────────────────────────────────────────
  {
    id: "chicago-asian",
    kind: "Everyday stats",
    prompt: "What percent of Chicago residents are Asian?",
    unit: "percent",
    answer: 7,
    answerText: "About 7%",
    explanation:
      "In the 2020 census, about 190,000 of Chicago's 2.7 million residents were Asian. People tend to overestimate the size of groups that are visible in their own neighbourhood or in the news.",
    source: {
      label: "Chicago Sun-Times, 2020 census",
      url: "https://chicago.suntimes.com/2021/11/9/22751188/asian-american-population-bridgeport-archer-avenue-chinatown-2020-census-mckinley-park-armour-square",
    },
  },
  {
    id: "income-above-mean",
    kind: "Skewed",
    prompt:
      "The mean (average) family income in the United States is $152,400. What percent of families earn more than that?",
    unit: "percent",
    answer: 33,
    answerText: "About a third (33%)",
    explanation:
      "Not 50%. Incomes are skewed: a small number of very high earners pull the average up, so most families sit below it. The median, the middle family, earns much less than the mean.",
    source: { label: "FRED, Mean Family Income (2025)", url: "https://fred.stlouisfed.org/data/MAFAINUSA646N" },
  },
  {
    id: "words-half",
    kind: "Skewed",
    prompt:
      "The Oxford English Dictionary has around 520,000 to 600,000 words. How many words would you need to cover 50% of everyday English text and speech?",
    unit: "count",
    countLabel: "words",
    answer: 100,
    answerText: "About 100 words",
    explanation:
      "Word use follows a power law (Zipf's law): a handful of words like \"the\", \"be\", \"to\" and \"of\" do most of the work. The 100 most common words make up about half of all written English.",
    source: { label: "Most common words in English", url: "https://en.wikipedia.org/wiki/Most_common_words_in_English" },
  },

  // ── Bell curves ──────────────────────────────────────────────────────
  {
    id: "women-taller",
    kind: "Bell curve",
    prompt: "US women average 5'3½\" and men 5'9\". What percent of women are taller than the average man?",
    unit: "percent",
    answer: 2,
    answerText: "About 2%",
    explanation:
      "The averages are only 5½ inches apart, but heights cluster tightly around the average: 95% of US women are 5'8\" or shorter. Being taller than the average man puts a woman in roughly the top 2%.",
    source: { label: "CDC anthropometric reference data, 2021–2023", url: "https://stacks.cdc.gov/view/cdc/174595/cdc_174595_DS1.pdf" },
  },
  {
    id: "low-birthweight",
    kind: "Bell curve",
    prompt: "What percent of US babies are born with a low birthweight (under 5½ lb)?",
    unit: "percent",
    answer: 8.5,
    answerText: "8.5%",
    explanation:
      "Birthweights form a bell curve around 7–7½ lb, but with a longer tail on the light side, mostly from premature births. That tail makes low birthweight more common than many people expect.",
    source: { label: "CDC FastStats, births 2024", url: "https://cdc.gov/nchs/fastats/birthweight.htm" },
  },
  {
    id: "sat-1400",
    kind: "Bell curve",
    prompt: "About 2 million students take the SAT each year. What percent score 1400 or higher (out of 1600)?",
    unit: "percent",
    answer: 7,
    answerText: "7%",
    explanation:
      "The average SAT score is about 1030, so 1400 is far out in the upper tail. Scores you hear about from friends and college admissions are a very unrepresentative sample.",
    source: {
      label: "College Board, 2025 SAT report",
      url: "https://reports.collegeboard.org/media/pdf/2025-total-group-sat-suite-of-assessments-annual-report_0.pdf",
    },
  },
  {
    id: "left-handed",
    kind: "Everyday stats",
    prompt: "What percent of people are left-handed?",
    unit: "percent",
    answer: 10.6,
    answerText: "About 10.6%",
    explanation:
      "A meta-analysis of more than 2 million people put left-handedness at about 10.6%. Depending on how strictly it's defined, estimates range from about 9% to 18%.",
    source: { label: "Papadatou-Pastou et al. (2020)", url: "https://neurosciencenews.com/left-handedness-study-16070/" },
  },

  // ── Skewed and power-law ─────────────────────────────────────────────
  {
    id: "top1-wealth",
    kind: "Skewed",
    prompt: "What share of all US household wealth do the richest 1% of households own?",
    unit: "percent",
    answer: 32.5,
    answerText: "About 32%",
    explanation:
      "Wealth is far more concentrated than income. The richest 1% of households hold about a third of all household wealth.",
    source: { label: "FRED, share of net worth held by the top 1% (2026)", url: "https://fred.stlouisfed.org/graph/?id=WFRBST01134" },
  },
  {
    id: "quakes-m5",
    kind: "Skewed",
    prompt: "About 140 earthquakes of magnitude 6 to 6.9 happen worldwide each year. How many of magnitude 5 to 5.9?",
    unit: "count",
    countLabel: "earthquakes",
    answer: 1500,
    answerText: "About 1,500",
    explanation:
      "Earthquakes follow a power law: each step down in magnitude is roughly 10 times more common. Small quakes are vastly more frequent than big ones.",
    source: { label: "USGS earthquake statistics", url: "https://www.usgs.gov/programs/earthquake-hazards/lists-maps-and-statistics" },
  },
  {
    id: "median-net-worth",
    kind: "Skewed",
    prompt: "The mean (average) net worth of US families is about $1.06 million. What's the median, in dollars?",
    unit: "dollars",
    answer: 192900,
    answerText: "$192,900",
    explanation:
      "The mean is more than five times the median. A small number of extremely wealthy families drag the average up, so the typical family has far less than the \"average\" suggests.",
    source: {
      label: "Federal Reserve, Survey of Consumer Finances 2022",
      url: "https://www.federalreserve.gov/publications/October-2023-changes-in-us-family-finances-from-2019-to-2022.htm",
    },
  },
  {
    id: "languages-half",
    kind: "Skewed",
    prompt:
      "About 7,000 languages are spoken in the world today. If you ranked them from most to fewest speakers, how many of the top languages would you need to cover half of the world's population?",
    unit: "count",
    countLabel: "languages",
    answer: 23,
    answerText: "23",
    explanation:
      "A few giants (Mandarin, Spanish, English, Hindi and so on) cover billions of people, while thousands of languages have only a few thousand speakers each.",
    source: { label: "Ethnologue", url: "https://ethnologue.com/insights/how-many-languages" },
  },
  {
    id: "counties-half",
    kind: "Skewed",
    prompt:
      "The US is divided into 3,142 counties. If you ranked them from most to least populated, how many of the biggest counties would it take to add up to half of all Americans?",
    unit: "count",
    countLabel: "counties",
    answer: 143,
    answerText: "143",
    explanation:
      "Under 5% of counties hold half the population. Big metro counties like Los Angeles County (about 10 million people) dwarf thousands of rural counties with only a few thousand residents.",
    source: { label: "US Census Bureau (2016 estimates)", url: "https://census.gov/library/stories/2017/10/big-and-small-counties.html" },
  },
  {
    id: "stocks-lose",
    kind: "Skewed",
    prompt:
      "Of all US stocks traded since 1926, what percent did worse over their lifetime than safe Treasury bills?",
    unit: "percent",
    answer: 58,
    answerText: "58%",
    explanation:
      "Most individual stocks lose to cash. The market's overall gains come from a tiny group of huge winners: about 4% of stocks account for all of the wealth the market created above Treasury bills.",
    source: { label: "Bessembinder (2018), via ASU", url: "https://news.wpcarey.asu.edu/20180917-do-stocks-outperform-treasury-bills" },
  },
  {
    id: "endangered-languages",
    kind: "Skewed",
    prompt: "What percent of the world's languages are endangered?",
    unit: "percent",
    answer: 40,
    answerText: "About 40%",
    explanation:
      "Because so many languages have very few speakers, a large share are at risk. Many have fewer than 1,000 users left.",
    source: { label: "Ethnologue", url: "https://ethnologue.com/insights/how-many-languages" },
  },

  // ── Everyday stats ───────────────────────────────────────────────────
  {
    id: "ever-lived",
    kind: "Everyday stats",
    prompt: "Of all the people who have ever been born, what percent are alive today?",
    unit: "percent",
    answer: 7,
    answerText: "About 7%",
    explanation:
      "About 117 billion people have ever been born, and about 8 billion are alive now. The claim that \"most people who ever lived are alive today\" is a myth.",
    source: { label: "Population Reference Bureau", url: "https://prb.org/articles/how-many-people-have-ever-lived-on-earth/" },
  },
  {
    id: "northern-hemisphere",
    kind: "Everyday stats",
    prompt: "What percent of the world's population lives in the Northern Hemisphere?",
    unit: "percent",
    answer: 87,
    answerText: "About 87%",
    explanation:
      "Most of the world's land, and nearly all of Asia, Europe and North America, is north of the equator. The Southern Hemisphere is mostly ocean.",
    source: { label: "Northern Hemisphere", url: "https://en.wikipedia.org/wiki/Northern_Hemisphere" },
  },
  {
    id: "bachelors",
    kind: "Everyday stats",
    prompt: "What percent of US adults aged 25 and over have a bachelor's degree or higher?",
    unit: "percent",
    answer: 38.6,
    answerText: "About 39%",
    explanation: "In 2024, 40.1% of women and 37.1% of men aged 25 and over had at least a bachelor's degree.",
    source: { label: "US Census Bureau, 2025", url: "https://www.census.gov/newsroom/press-releases/2025/educational-attainment-data.html" },
  },
  {
    id: "internet",
    kind: "Everyday stats",
    prompt: "What percent of the world's population uses the internet?",
    unit: "percent",
    answer: 75,
    answerText: "About 75%",
    explanation: "About 6 billion people were online in 2025, roughly three in four people worldwide.",
    source: { label: "ITU Facts and Figures 2025", url: "https://www.itu.int/en/mediacentre/Pages/PR-2025-11-17-Facts-and-Figures.aspx" },
  },
  {
    id: "over-65",
    kind: "Everyday stats",
    prompt: "What percent of Americans are 65 or older?",
    unit: "percent",
    answer: 18,
    answerText: "18%",
    explanation: "About 61 million Americans were 65 or older in 2024, compared with 73 million children under 18.",
    source: { label: "US Census Bureau, 2025", url: "https://www.census.gov/newsroom/press-releases/2025/older-adults-outnumber-children.html" },
  },
  {
    id: "fresh-water",
    kind: "Everyday stats",
    prompt: "What percent of Earth's water is fresh water?",
    unit: "percent",
    answer: 2.5,
    answerText: "About 2.5%",
    explanation:
      "About 96.5% of Earth's water is in the salty oceans. Most of the fresh water is locked in ice caps and glaciers, so the water in lakes and rivers is a tiny sliver.",
    source: { label: "USGS", url: "https://usgs.gov/media/images/distribution-water-and-above-earth" },
  },
  {
    id: "twins",
    kind: "Everyday stats",
    prompt: "What percent of US births are twins?",
    unit: "percent",
    answer: 3,
    answerText: "About 3%",
    explanation: "The twin birth rate was 30.1 per 1,000 births in 2024, down from a peak of 33.9 in 2014.",
    source: { label: "CDC, 2014–2024", url: "https://cdc.gov/nchs/data/hestat/hestat117.htm" },
  },
  {
    id: "o-negative",
    kind: "Everyday stats",
    prompt: "What percent of Americans have O-negative blood, the universal donor type?",
    unit: "percent",
    answer: 7,
    answerText: "About 7%",
    explanation:
      "O-negative blood can be given to almost anyone, which is why blood banks always need it, but only about 7% of people have it. O-positive is far more common, at about 38%.",
    source: { label: "American Red Cross", url: "https://www.redcrossblood.org/donate-blood/blood-types/o-blood-type.html" },
  },
  {
    id: "india-china",
    kind: "Everyday stats",
    prompt: "What percent of the world's population lives in India or China?",
    unit: "percent",
    answer: 35,
    answerText: "About 35%",
    explanation: "India (about 1.47 billion) and China (about 1.42 billion) together hold more than a third of the world's 8.2 billion people.",
    source: { label: "DataReportal, from UN data (2025)", url: "https://datareportal.com/reports/digital-2026-global-population-trends" },
  },
  {
    id: "urban",
    kind: "Everyday stats",
    prompt: "What percent of Americans live in urban areas?",
    unit: "percent",
    answer: 80,
    answerText: "80%",
    explanation: "In the 2020 census, 80% of Americans lived in urban areas, even though urban areas cover only a small part of the country's land.",
    source: { label: "US Census Bureau, 2020 census", url: "https://census.gov/newsroom/press-releases/2022/urban-rural-populations.html" },
  },
  {
    id: "ocean",
    kind: "Everyday stats",
    prompt: "What percent of Earth's surface is covered by ocean?",
    unit: "percent",
    answer: 71,
    answerText: "About 71%",
    explanation: "The ocean covers just over 70% of the planet's surface and holds about 97% of its water.",
    source: { label: "NOAA", url: "https://oceanservice.noaa.gov/facts/oceanwater.html" },
  },

  // ── Exponential surprises ────────────────────────────────────────────
  {
    id: "humans-minutes",
    kind: "Exponential",
    prompt:
      "If Earth's 4.5-billion-year history were squeezed into one calendar year, how many minutes before 11:59 PM on December 31 would modern humans appear?",
    unit: "minutes",
    answer: 34,
    answerText: "About 34 minutes",
    explanation:
      "Modern humans have been around for about 300,000 years, which is about 35 minutes of the cosmic year. All of recorded history, about 5,000 years, fits into the last 35 seconds.",
    source: { label: "Smithsonian, Homo sapiens (about 300,000 years ago)", url: "https://humanorigins.si.edu/evidence/human-fossils/species/homo-sapiens" },
  },

  // ── Years ─────────────────────────────────────────────────────────────
  {
    id: "moon-landing",
    kind: "History",
    prompt: "In what year did humans first land on the Moon?",
    unit: "year",
    answer: 1969,
    answerText: "1969",
    explanation: "Apollo 11 landed on July 20, 1969, and Neil Armstrong and Buzz Aldrin walked on the surface that day. It's a good anchor for the other dates in this game.",
    source: { label: "NASA, Apollo 11", url: "https://www.nasa.gov/mission/apollo-11/" },
  },
  {
    id: "first-email",
    kind: "History",
    prompt: "In what year was the first email sent?",
    unit: "year",
    answer: 1971,
    answerText: "1971",
    explanation: "Ray Tomlinson sent the first networked email in 1971, between two computers side by side, over ARPANET. That's only two years after the Moon landing. He also picked the @ sign to separate the user from the computer.",
    source: { label: "Centre for Computing History", url: "https://www.computinghistory.org.uk/det/6116/first-e-mail-sent-by-ray-tomlinson" },
  },
  {
    id: "penicillin",
    kind: "History",
    prompt: "In what year was penicillin discovered?",
    unit: "year",
    answer: 1928,
    answerText: "1928",
    explanation: "Alexander Fleming noticed in 1928 that mould had killed bacteria in a dish he'd left out. Antibiotics only became widely available in the 1940s, so they're younger than many people's grandparents.",
    source: { label: "American Chemical Society", url: "https://www.acs.org/education/whatischemistry/landmarks/flemingpenicillin.html" },
  },
  {
    id: "pluto",
    kind: "History",
    prompt: "In what year was Pluto discovered?",
    unit: "year",
    answer: 1930,
    answerText: "1930",
    explanation: "Clyde Tombaugh found Pluto in 1930. It was reclassified as a dwarf planet in 2006, so it was officially a planet for only 76 years.",
    source: { label: "History.com, the rise and fall of planet Pluto", url: "https://history.com/news/the-rise-and-fall-of-planet-pluto" },
  },
  {
    id: "first-photograph",
    kind: "History",
    prompt: "In what year was the oldest surviving photograph taken?",
    unit: "year",
    answer: 1826,
    answerText: "1826 (or 1827)",
    explanation: "Nicéphore Niépce's \"View from the Window at Le Gras\" needed an exposure of hours, possibly days. It's dated to 1826 or 1827, so either answer scores full marks.",
    source: { label: "Harry Ransom Center, University of Texas", url: "https://www.hrc.utexas.edu/press/releases/2012/first-photograph-to-travel.html" },
  },
  {
    id: "fax-machine",
    kind: "History",
    prompt: "In what year was the fax machine invented?",
    unit: "year",
    answer: 1843,
    answerText: "1843",
    explanation: "Alexander Bain patented his \"Electric Printing Telegraph\" in 1843, more than 30 years before the telephone (1876) and before the American Civil War.",
    source: { label: "Fax (Wikipedia)", url: "https://en.wikipedia.org/wiki/Fax" },
  },
  {
    id: "nintendo",
    kind: "History",
    prompt: "In what year was Nintendo founded?",
    unit: "year",
    answer: 1889,
    answerText: "1889",
    explanation: "Fusajiro Yamauchi started Nintendo in Kyoto in 1889 to make hanafuda, Japanese playing cards. Video games came almost a century later.",
    source: { label: "Nintendo, company history", url: "https://www.nintendo.co.jp/en/corporate/en/history/index.html" },
  },
  {
    id: "oxford",
    kind: "History",
    prompt: "In what year did teaching begin at the University of Oxford?",
    unit: "year",
    answer: 1096,
    answerText: "1096",
    explanation: "Oxford has no clear founding date, but teaching existed there in some form by 1096. That makes it older than the Aztec Empire, whose capital Tenochtitlan was founded in 1325.",
    source: { label: "University of Oxford, history", url: "https://ox.ac.uk/about/the-university/history" },
  },
  {
    id: "guillotine",
    kind: "History",
    prompt: "In what year did France carry out its last execution by guillotine?",
    unit: "year",
    answer: 1977,
    answerText: "1977",
    explanation: "Hamida Djandoubi was executed in Marseille in September 1977, a few months after Star Wars came out. France abolished the death penalty in 1981.",
    source: { label: "Hamida Djandoubi (Wikipedia)", url: "https://en.wikipedia.org/wiki/Hamida_Djandoubi" },
  },
  {
    id: "lighter",
    kind: "History",
    prompt: "In what year was the first lighter invented?",
    unit: "year",
    answer: 1823,
    answerText: "1823",
    explanation: "Johann Döbereiner's lamp of 1823 made a flame from hydrogen and platinum. The first friction matches only went on sale a few years later, in 1827, so lighters came first.",
    source: { label: "Science Museum Group", url: "https://collection.sciencemuseumgroup.org.uk/objects/co8076929/german-dobereiners-lamp-1823-1889" },
  },
  {
    id: "first-youtube-video",
    kind: "History",
    prompt: "In what year was the first YouTube video uploaded?",
    unit: "year",
    answer: 2005,
    answerText: "2005",
    explanation:
      "On April 23, 2005, co-founder Jawed Karim uploaded \"Me at the zoo\", 18 seconds of him in front of the elephants at the San Diego Zoo. Google bought YouTube 18 months later for $1.65 billion.",
    source: {
      label: "NBC Washington",
      url: "https://www.nbcwashington.com/news/national-international/20-years-ago-an-18-second-video-recorded-at-the-san-diego-zoo-launched-youtube/3898015/",
    },
  },
  {
    id: "mammoths",
    kind: "Everyday stats",
    prompt: "How many years ago did the last woolly mammoths die out?",
    unit: "years",
    answer: 4000,
    answerText: "About 4,000 years ago",
    explanation: "Most mammoths vanished about 10,000 years ago, but a small population survived on Wrangel Island, off Siberia, until about 4,000 years ago. By then the Egyptian pyramids had already been built.",
    source: { label: "National Geographic", url: "https://www.nationalgeographic.com/science/article/woolly-mammoth-last-extinction-genetics" },
  },

  // ── Nature and space ─────────────────────────────────────────────────
  {
    id: "cleopatra-pyramid",
    kind: "History",
    prompt: "Cleopatra was born how many years after the Great Pyramid of Giza was built?",
    unit: "years",
    answer: 2500,
    answerText: "About 2,500 years",
    explanation:
      "The Great Pyramid was finished around 2560 BC and Cleopatra was born in 69 BC. She lived closer in time to the Moon landing (about 2,040 years later) than to the building of the pyramid.",
    source: {
      label: "WorldAtlas",
      url: "https://www.worldatlas.com/articles/so-cleopatra-lived-closer-in-time-to-the-first-lunar-landing-than-the-great-pyramids.html",
    },
  },
  {
    id: "ants-per-human",
    kind: "Everyday stats",
    prompt: "How many ants are alive on Earth for every human?",
    unit: "count",
    countLabel: "ants",
    answer: 2_500_000,
    answerText: "About 2.5 million",
    explanation:
      "A 2022 study pooling 489 field surveys estimated about 20 quadrillion ants on Earth (20,000,000,000,000,000). Split among 8 billion people, that's about 2.5 million ants each.",
    source: { label: "Schultheiss et al., PNAS (2022)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC9546634" },
  },
  {
    id: "bee-lifetime-flight",
    kind: "Everyday stats",
    prompt: "How far does a worker honey bee fly in its lifetime, in kilometers?",
    unit: "km",
    answer: 800,
    answerText: "About 800 km",
    explanation:
      "A summer worker bee lives only about 6 weeks, but spends its last few weeks foraging nonstop. Its wings wear out after about 800 km (500 miles) of flight, and then it dies.",
    source: { label: "Bee Health (Extension)", url: "https://bee-health.extension.org/how-long-do-worker-honey-bees-live" },
  },
  {
    id: "earths-in-sun",
    kind: "Exponential",
    prompt: "How many Earths would fit inside the Sun?",
    unit: "count",
    countLabel: "Earths",
    answer: 1_300_000,
    answerText: "About 1.3 million",
    explanation:
      "The Sun is about 109 times wider than Earth. Volume grows with the cube of width, so 109 × 109 × 109 gives about 1.3 million Earths.",
    source: { label: "Universe Today", url: "https://www.universetoday.com/articles/how-many-earths-can-fit-in-the-sun" },
  },
  {
    id: "sunlight-minutes",
    kind: "Everyday stats",
    prompt: "How long does light from the Sun take to reach Earth, in minutes?",
    unit: "minutes",
    answer: 8.3,
    answerText: "About 8⅓ minutes",
    explanation:
      "The Sun is about 150 million km away and light travels about 300,000 km a second, so it takes about 500 seconds: 8 minutes 20 seconds. If the Sun vanished, we wouldn't know for 8 minutes.",
    source: { label: "Universe Today", url: "https://www.universetoday.com/articles/how-long-does-it-take-sunlight-to-reach-the-earth" },
  },

  // ── Everyday life ────────────────────────────────────────────────────
  {
    id: "flew-2018",
    kind: "Everyday stats",
    prompt: "What percent of the world's population took at least one flight in 2018?",
    unit: "percent",
    answer: 11,
    answerText: "About 11%",
    explanation:
      "Flying feels routine if you do it, but most people don't. Just 1% of the world's population caused about half of all aviation emissions that year.",
    source: {
      label: "Gössling & Humpe, Global Environmental Change (2020)",
      url: "https://www.lunduniversity.lu.se/article/one-percent-worlds-population-accounts-more-half-flying-emissions",
    },
  },
  {
    id: "traffic-hours",
    kind: "Everyday stats",
    prompt: "How many hours did the typical US driver lose to traffic jams in 2024?",
    unit: "hours",
    answer: 43,
    answerText: "About 43 hours",
    explanation:
      "That's a full work week stuck in traffic. In the worst cities, like New York and Chicago, drivers lost over 100 hours.",
    source: { label: "INRIX 2024 Global Traffic Scorecard", url: "https://inrix.com/press-releases/2024-global-traffic-scorecard-us/" },
  },
  {
    id: "tv-leisure",
    kind: "Everyday stats",
    prompt: "What percent of Americans' leisure time is spent watching TV?",
    unit: "percent",
    answer: 50,
    answerText: "About half (50%)",
    explanation:
      "Americans have about 5.2 hours of leisure a day and spend 2.6 of them watching TV. Socializing, exercise and reading each get a small fraction of that.",
    source: { label: "BLS American Time Use Survey (2025)", url: "https://www.bls.gov/news.release/atus.nr0.htm" },
  },
  {
    id: "phone-touches",
    kind: "Everyday stats",
    prompt: "How many times a day does the average person touch their phone (every tap, swipe and type)?",
    unit: "count",
    countLabel: "touches",
    answer: 2617,
    answerText: "About 2,600",
    explanation:
      "Researchers recorded every touch from 94 people for 5 days. The heaviest 10% of users touched their phones over 5,400 times a day.",
    source: { label: "dscout", url: "https://dscout.com/people-nerds/mobile-touches" },
  },
  {
    id: "food-wasted",
    kind: "Everyday stats",
    prompt: "What percent of the food available to shoppers and diners worldwide gets thrown away?",
    unit: "percent",
    answer: 19,
    answerText: "About 19%",
    explanation:
      "That's over 1 billion tonnes a year, and 60% of it is thrown out at home. Another 13% is lost earlier, between the farm and the shop.",
    source: { label: "UN Food Waste Index Report 2024", url: "https://wedocs.unep.org/bitstream/handle/20.500.11822/45275/Food-Waste-Index-2024-key-messages.pdf?sequence=4" },
  },
  {
    id: "steps-per-day",
    kind: "Everyday stats",
    prompt: "Phone data from 700,000 people in 111 countries tracked their steps. How many steps did the average person take per day?",
    unit: "count",
    countLabel: "steps",
    answer: 4961,
    answerText: "About 5,000 steps",
    explanation:
      "Half the famous 10,000-step goal, which started as a 1960s Japanese pedometer slogan, not science. Hong Kong averaged the most (about 6,900) and Indonesia the fewest (about 3,500).",
    source: { label: "Althoff et al., Nature (2017)", url: "https://homes.cs.washington.edu/~althoff/docs/activity-inequality-althoffetal-nature.pdf" },
  },
  {
    id: "shower-minutes",
    kind: "Everyday stats",
    prompt: "How long does the average American shower last, in minutes?",
    unit: "minutes",
    answer: 7.8,
    answerText: "About 8 minutes",
    explanation:
      "Researchers measured real showers with water meters in homes across North America. At about 2 gallons a minute, that's around 16 gallons (60 liters) per shower.",
    source: { label: "Alliance for Water Efficiency", url: "https://home-water-works.org/indoor-use/showers" },
  },

  // ── Conversions ──────────────────────────────────────────────────────
  {
    id: "feet-in-mile",
    kind: "Conversion",
    prompt: "How many feet are in a mile?",
    unit: "count",
    countLabel: "feet",
    answer: 5280,
    answerText: "5,280 feet",
    explanation:
      "The mile comes from the Roman mille passus, 1,000 paces. England later stretched it to 8 furlongs (a furlong is the length of a plowed furrow, 660 feet), giving the odd 5,280.",
    source: { label: "NIST Handbook 44, Appendix C", url: "https://www.nist.gov/document/2026-nist-handbook-44-appendix-c" },
  },
  {
    id: "yards-in-mile",
    kind: "Conversion",
    prompt: "How many yards are in a mile?",
    unit: "count",
    countLabel: "yards",
    answer: 1760,
    answerText: "1,760 yards",
    explanation:
      "5,280 feet divided by 3 feet per yard. That's about 17½ American football fields, not counting the end zones.",
    source: { label: "NIST Handbook 44, Appendix C", url: "https://www.nist.gov/document/2026-nist-handbook-44-appendix-c" },
  },
  {
    id: "acres-in-sq-mile",
    kind: "Conversion",
    prompt: "How many acres are in a square mile?",
    unit: "count",
    countLabel: "acres",
    answer: 640,
    answerText: "640 acres",
    explanation:
      "A square mile is 8 furlongs by 8 furlongs, and each acre is a tenth of a square furlong. Old US land grants were often a quarter section: 160 acres.",
    source: { label: "NIST Handbook 44, Appendix C", url: "https://www.nist.gov/document/2026-nist-handbook-44-appendix-c" },
  },
  {
    id: "oz-in-gallon",
    kind: "Conversion",
    prompt: "How many US fluid ounces are in a gallon?",
    unit: "count",
    countLabel: "ounces",
    answer: 128,
    answerText: "128 fluid ounces",
    explanation:
      "A gallon is 4 quarts, a quart 2 pints, a pint 2 cups, and a cup 8 fluid ounces: 4 × 2 × 2 × 8 = 128.",
    source: { label: "NIST Handbook 44, Appendix C", url: "https://www.nist.gov/document/2026-nist-handbook-44-appendix-c" },
  },
  {
    id: "cups-in-gallon",
    kind: "Conversion",
    prompt: "How many cups are in a gallon?",
    unit: "count",
    countLabel: "cups",
    answer: 16,
    answerText: "16 cups",
    explanation:
      "A gallon is 4 quarts and each quart is 4 cups. A gallon of milk is enough to fill 16 glasses.",
    source: { label: "NIST Handbook 44, Appendix C", url: "https://www.nist.gov/document/2026-nist-handbook-44-appendix-c" },
  },
  {
    id: "tsp-in-cup",
    kind: "Conversion",
    prompt: "How many teaspoons are in a cup?",
    unit: "count",
    countLabel: "teaspoons",
    answer: 48,
    answerText: "48 teaspoons",
    explanation:
      "A cup is 16 tablespoons, and each tablespoon is 3 teaspoons.",
    source: { label: "NIST Handbook 44, Appendix C", url: "https://www.nist.gov/document/2026-nist-handbook-44-appendix-c" },
  },
  {
    id: "ml-in-cup",
    kind: "Conversion",
    prompt: "How many milliliters are in a US cup?",
    unit: "count",
    countLabel: "milliliters",
    answer: 236.6,
    answerText: "About 237 milliliters",
    explanation:
      "A US cup is 8 fluid ounces, and a fluid ounce is about 29.6 ml. Recipes from Australia, Canada and the UK often use a metric cup of 250 ml instead.",
    source: { label: "NIST Handbook 44, Appendix C", url: "https://www.nist.gov/document/2026-nist-handbook-44-appendix-c" },
  },
  {
    id: "liters-in-gallon",
    kind: "Conversion",
    prompt: "How many liters are in a US gallon?",
    unit: "count",
    countLabel: "liters",
    answer: 3.785,
    answerText: "About 3.8 liters",
    explanation:
      "A US gallon is defined as exactly 231 cubic inches, about 3.785 liters. The UK's imperial gallon is bigger: about 4.55 liters.",
    source: { label: "NIST Handbook 44, Appendix C", url: "https://www.nist.gov/document/2026-nist-handbook-44-appendix-c" },
  },
  {
    id: "grams-in-ounce",
    kind: "Conversion",
    prompt: "How many grams are in an ounce (by weight)?",
    unit: "count",
    countLabel: "grams",
    answer: 28.35,
    answerText: "About 28 grams",
    explanation:
      "An ounce is a sixteenth of a pound: about 28.35 grams. A slice of bread weighs about an ounce.",
    source: { label: "NIST Handbook 44, Appendix C", url: "https://www.nist.gov/document/2026-nist-handbook-44-appendix-c" },
  },
  {
    id: "lb-in-kg",
    kind: "Conversion",
    prompt: "How many pounds are in a kilogram?",
    unit: "count",
    countLabel: "pounds",
    answer: 2.205,
    answerText: "About 2.2 pounds",
    explanation:
      "Since 1959 the pound has been defined as exactly 0.45359237 kg, so a kilogram is about 2.205 pounds.",
    source: { label: "NIST Handbook 44, Appendix C", url: "https://www.nist.gov/document/2026-nist-handbook-44-appendix-c" },
  },
  {
    id: "km-in-mile",
    kind: "Conversion",
    prompt: "How many kilometers are in a mile?",
    unit: "count",
    countLabel: "km",
    answer: 1.609,
    answerText: "About 1.6 km",
    explanation:
      "A mile is exactly 1.609344 km. A handy coincidence: the ratio is close to the golden ratio (1.618), so neighbouring Fibonacci numbers convert roughly: 5 miles ≈ 8 km.",
    source: { label: "NIST Handbook 44, Appendix C", url: "https://www.nist.gov/document/2026-nist-handbook-44-appendix-c" },
  },
  {
    id: "inches-in-meter",
    kind: "Conversion",
    prompt: "How many inches are in a meter?",
    unit: "count",
    countLabel: "inches",
    answer: 39.37,
    answerText: "About 39.4 inches",
    explanation:
      "Since 1959 an inch has been exactly 2.54 cm, so a meter is about 39.37 inches, a little over a yard (36 inches).",
    source: { label: "NIST Handbook 44, Appendix C", url: "https://www.nist.gov/document/2026-nist-handbook-44-appendix-c" },
  },

  // ── Sports ───────────────────────────────────────────────────────────
  {
    id: "nfl-action",
    kind: "Sports",
    prompt: "In a typical NFL game, which takes over 3 hours to broadcast, how many minutes is the ball actually in play?",
    unit: "minutes",
    answer: 11,
    answerText: "About 11 minutes",
    explanation:
      "A Wall Street Journal study timed every play from snap to whistle. The rest is huddles, players walking back to the line, replays and ads. About 60% of the broadcast shows players standing around between plays.",
    source: { label: "Wall Street Journal study, via Sports Video Group", url: "https://www.sportsvideo.org/2010/01/15/the-longest-11-minutes-in-sports/" },
  },
  {
    id: "mlb-action",
    kind: "Sports",
    prompt: "In a typical 3-hour MLB game, how many minutes of actual action are there (pitches, swings, running)?",
    unit: "minutes",
    answer: 18,
    answerText: "About 18 minutes",
    explanation:
      "A Wall Street Journal study stopwatched games and found just under 18 minutes of action. Most of a baseball game is time between pitches.",
    source: { label: "PolitiFact, on the Wall Street Journal's study", url: "https://www.politifact.com/factchecks/2018/apr/06/snapple/are-there-only-18-minutes-action-baseball-game/" },
  },
  {
    id: "soccer-in-play",
    kind: "Sports",
    prompt: "In a Premier League soccer match, what percent of the match is the ball actually in play?",
    unit: "percent",
    answer: 55,
    answerText: "About 55%",
    explanation:
      "Throw-ins, free kicks, goal kicks, injuries and celebrations eat up the rest. Of roughly 100 minutes including stoppage time, the ball is in play for about 55.",
    source: { label: "The Analyst (Opta), Premier League ball-in-play time", url: "https://theanalyst.com/articles/premier-league-ball-in-play-are-we-seeing-less-football-2025-26" },
  },
  {
    id: "fastest-pitch",
    kind: "Sports",
    prompt: "What's the fastest pitch ever recorded in MLB, in mph?",
    unit: "mph",
    answer: 105.8,
    answerText: "105.8 mph",
    explanation:
      "Aroldis Chapman threw it in 2010. At that speed the ball reaches the plate in under 0.4 seconds.",
    source: { label: "MLB.com, Statcast speed records", url: "https://www.mlb.com/news/speediest-plays-in-statcast-history" },
  },
  {
    id: "fastest-serve",
    kind: "Sports",
    prompt: "What's the fastest tennis serve ever recorded, in mph?",
    unit: "mph",
    answer: 163.7,
    answerText: "163.7 mph",
    explanation:
      "Australia's Sam Groth hit it at a tournament in South Korea in 2012. The ATP doesn't count it as the official record because it came at a lower-level event.",
    source: { label: "Fastest recorded tennis serves (Wikipedia)", url: "https://en.wikipedia.org/wiki/Fastest_recorded_tennis_serves" },
  },
  {
    id: "midfielder-km",
    kind: "Sports",
    prompt: "How far does a pro soccer midfielder run in a typical match, in kilometers?",
    unit: "km",
    answer: 11,
    answerText: "About 11 km",
    explanation:
      "Central midfielders cover the most ground of any position, about 7 miles a match. Goalkeepers cover about half that.",
    source: { label: "Sports Illustrated, using PlayerData tracking", url: "https://www.si.com/soccer/how-many-miles-do-soccer-players-run-in-a-game" },
  },
  {
    id: "tour-de-france-km",
    kind: "Sports",
    prompt: "How long was the 2025 Tour de France in total, in kilometers?",
    unit: "km",
    answer: 3337,
    answerText: "About 3,340 km",
    explanation:
      "Riders covered 3,337 km in 21 stages over 3 weeks, with just 2 rest days. Recent editions range from about 3,300 to 3,700 km.",
    source: { label: "Rouleur", url: "https://rouleur.cc/racing/how-long-is-the-tour-de-france" },
  },
  {
    id: "high-jump",
    kind: "Sports",
    prompt: "What's the men's high jump world record, in meters?",
    unit: "meters",
    answer: 2.45,
    answerText: "2.45 meters",
    explanation:
      "That's just over 8 feet, set by Cuba's Javier Sotomayor in 1993. Nobody has beaten it since.",
    source: { label: "Track & Field News, men's world records", url: "https://trackandfieldnews.com/records/mens-world-records/" },
  },
  {
    id: "long-jump",
    kind: "Sports",
    prompt: "What's the men's long jump world record, in meters?",
    unit: "meters",
    answer: 8.95,
    answerText: "8.95 meters",
    explanation:
      "That's about 29 feet 4 inches, set by Mike Powell at the 1991 World Championships. It's one of the oldest world records in athletics.",
    source: { label: "Track & Field News, men's world records", url: "https://trackandfieldnews.com/records/mens-world-records/" },
  },
  {
    id: "ncaa-to-nba",
    kind: "Sports",
    prompt: "What percent of NCAA men's basketball players who are eligible for the NBA draft get picked?",
    unit: "percent",
    answer: 1,
    answerText: "About 1%",
    explanation:
      "In the 2024 draft, 43 of about 4,400 eligible NCAA players were picked. Most of the 58 draft slots went to college players, but there are thousands of them.",
    source: { label: "NCAA, estimated probability of competing in professional athletics", url: "https://www.ncaa.org/about/resources/research/estimated-probability-competing-professional-sports" },
  },
  {
    id: "tour-calories",
    kind: "Sports",
    prompt: "How many calories does a Tour de France rider eat on one of the hardest mountain stages?",
    unit: "count",
    countLabel: "calories",
    answer: 8000,
    answerText: "About 8,000 calories",
    explanation:
      "That's about 4 times what an average adult eats in a day. Riders eat constantly on the bike, up to 120 grams of carbohydrate an hour, just to keep going.",
    source: { label: "BikeRadar, with a former EF Education team nutritionist", url: "https://www.bikeradar.com/news/how-many-calories-do-riders-consume-on-the-biggest-mountain-days" },
  },
  {
    id: "super-bowl-ticket",
    kind: "Sports",
    prompt: "How much did a ticket to the first Super Bowl, in 1967, cost, in dollars?",
    unit: "dollars",
    answer: 12,
    answerText: "About $12",
    explanation:
      "About $115 in today's money. Super Bowl I didn't even sell out: about a third of the seats were empty.",
    source: { label: "Mental Floss, 8 facts about Super Bowl I", url: "https://www.mentalfloss.com/article/91643/8-facts-about-super-bowl-i" },
  },
  {
    id: "mlb-hot-dogs",
    kind: "Sports",
    prompt: "How many hot dogs do fans eat at MLB ballparks in a season?",
    unit: "count",
    countLabel: "hot dogs",
    answer: 19100000,
    answerText: "About 19 million",
    explanation:
      "That's enough hot dogs, laid end to end, to stretch from Los Angeles to Chicago. Fans also eat about 5 million sausages.",
    source: { label: "National Hot Dog and Sausage Council, via CBS News (2022)", url: "https://www.cbsnews.com/minnesota/news/baseball-fans-expected-to-devour-19m-hot-dogs-this-season" },
  },
  {
    id: "golf-balls-lost",
    kind: "Sports",
    prompt: "How many golf balls are lost or thrown away in the US each year?",
    unit: "count",
    countLabel: "golf balls",
    answer: 300000000,
    answerText: "About 300 million",
    explanation:
      "Many end up in ponds and lakes, where divers collect and resell them. A golf ball can take 100 to 1,000 years to break down.",
    source: { label: "Cronkite News, citing the Danish Golf Union", url: "https://cronkitenews.azpbs.org/2018/02/15/recycling-deep-dive-golf-balls-land-water-hazards-often-find-new-life/" },
  },
  {
    id: "baseball-stitches",
    kind: "Sports",
    prompt: "How many stitches are on a baseball?",
    unit: "count",
    countLabel: "stitches",
    answer: 108,
    answerText: "108 double stitches",
    explanation:
      "Every official baseball is sewn by hand, with 108 double stitches of red thread holding the two figure-8 pieces of leather together.",
    source: { label: "Library of Congress", url: "https://blogs.loc.gov/loc/2018/03/baseballs-the-heart-of-the-matter/" },
  },
  {
    id: "basketball-invented",
    kind: "History",
    prompt: "In what year was basketball invented?",
    unit: "year",
    answer: 1891,
    answerText: "1891",
    explanation:
      "James Naismith, a teacher in Springfield, Massachusetts, invented it to keep his class busy indoors over the winter. The first hoops were peach baskets, so someone had to fetch the ball after every basket.",
    source: { label: "James Naismith (Wikipedia)", url: "https://en.wikipedia.org/wiki/James_Naismith" },
  },
  {
    id: "first-modern-olympics",
    kind: "History",
    prompt: "In what year were the first modern Olympics held?",
    unit: "year",
    answer: 1896,
    answerText: "1896",
    explanation:
      "They were held in Athens, with about 240 athletes from 14 countries, all men. Women first competed 4 years later, in Paris.",
    source: { label: "1896 Summer Olympics (Wikipedia)", url: "https://en.wikipedia.org/wiki/1896_Summer_Olympics" },
  },
  {
    id: "first-world-cup",
    kind: "History",
    prompt: "In what year was the first FIFA World Cup played?",
    unit: "year",
    answer: 1930,
    answerText: "1930",
    explanation:
      "Uruguay hosted and won it. Only 13 teams took part, because many European teams didn't want to make the 2-week boat trip to South America.",
    source: { label: "1930 FIFA World Cup (Wikipedia)", url: "https://en.wikipedia.org/wiki/1930_FIFA_World_Cup" },
  },
  {
    id: "first-wimbledon",
    kind: "History",
    prompt: "In what year was the first Wimbledon tournament played?",
    unit: "year",
    answer: 1877,
    answerText: "1877",
    explanation:
      "It was a men's singles event with 22 players, organized by a croquet club to pay for a pony-drawn roller for its lawns.",
    source: { label: "1877 Wimbledon Championship (Wikipedia)", url: "https://en.wikipedia.org/wiki/1877_Wimbledon_Championship" },
  },

  // ── Movies and music ─────────────────────────────────────────────────
  {
    id: "titanic-budget",
    kind: "Movies & music",
    prompt: "How much did Titanic (1997) cost to make, in dollars?",
    unit: "dollars",
    answer: 200000000,
    answerText: "About $200 million",
    explanation:
      "It was budgeted at $100 million and ended up costing about twice that, then the most expensive movie ever made. It went on to make over $1.8 billion in its first run.",
    source: { label: "HISTORY", url: "https://www.history.com/this-day-in-history/March-23/james-camerons-titanic-wins-11-academy-awards" },
  },
  {
    id: "avatar-gross",
    kind: "Movies & music",
    prompt: "How much has Avatar (2009) made at the box office worldwide, including re-releases, in dollars?",
    unit: "dollars",
    answer: 2923710708,
    answerText: "About $2.9 billion",
    explanation:
      "It's the highest-grossing movie of all time, helped by re-releases in China in 2021 and worldwide in 2022.",
    source: { label: "Box Office Mojo", url: "https://www.boxofficemojo.com/title/tt0499549" },
  },
  {
    id: "blair-witch-budget",
    kind: "Movies & music",
    prompt: "How much did The Blair Witch Project (1999) cost to shoot, in dollars?",
    unit: "dollars",
    answer: 60000,
    answerText: "About $60,000",
    explanation:
      "It was shot over 8 days on handheld cameras, and went on to make about $249 million worldwide: over 4,000 times its budget.",
    source: { label: "Box Office Mojo", url: "https://www.boxofficemojo.com/title/tt0185937" },
  },
  {
    id: "halftime-pay",
    kind: "Movies & music",
    prompt: "How much does a Super Bowl halftime headliner get paid for the performance, in dollars?",
    unit: "dollars",
    answer: 1000,
    answerText: "About $1,000",
    explanation:
      "Performers get union scale, about $1,000 a day. The NFL covers production costs, and the artists do it for the exposure: a record-sized TV audience.",
    source: { label: "CBS News", url: "https://www.cbsnews.com/news/do-super-bowl-halftime-performers-get-paid" },
  },
  {
    id: "old-town-road-weeks",
    kind: "Movies & music",
    prompt: "How many weeks did \"Old Town Road\" by Lil Nas X spend at No. 1 on the Billboard Hot 100?",
    unit: "count",
    countLabel: "weeks",
    answer: 19,
    answerText: "19 weeks",
    explanation:
      "In 2019 it broke the record of 16 weeks held by \"Despacito\" and Mariah Carey's \"One Sweet Day\".",
    source: { label: "Stereogum", url: "https://stereogum.com/2054382/old-town-road-number-1-19-weeks/news" },
  },
  {
    id: "titanic-oscars",
    kind: "Movies & music",
    prompt: "How many Oscars did Titanic (1997) win?",
    unit: "count",
    countLabel: "Oscars",
    answer: 11,
    answerText: "11",
    explanation:
      "That tied the record set by Ben-Hur (1959), later matched again by The Lord of the Rings: The Return of the King.",
    source: { label: "HISTORY", url: "https://www.history.com/this-day-in-history/March-23/james-camerons-titanic-wins-11-academy-awards" },
  },
  {
    id: "longest-best-picture",
    kind: "Movies & music",
    prompt: "How long is the longest movie ever to win Best Picture, in minutes?",
    unit: "minutes",
    answer: 238,
    answerText: "About 238 minutes",
    explanation:
      "Gone with the Wind (1939) runs nearly 4 hours with its overture and intermission. Lawrence of Arabia comes close at about 3 hours 40 minutes.",
    source: { label: "/Film", url: "https://www.slashfilm.com/1752557/oscars-longest-shortest-best-picture-winners" },
  },
  {
    id: "thriller-sales",
    kind: "Movies & music",
    prompt: "How many copies has Michael Jackson's album Thriller sold worldwide?",
    unit: "count",
    countLabel: "copies",
    answer: 67000000,
    answerText: "Over 67 million (estimated)",
    explanation:
      "It's the best-selling album ever. Sales estimates vary a lot by source; Guinness puts it at over 67 million.",
    source: { label: "Guinness World Records", url: "https://guinnessworldrecords.com/world-records/70133-best-selling-album" },
  },
  {
    id: "toy-story-years",
    kind: "Movies & music",
    prompt: "How many years did it take Pixar to make Toy Story (1995)?",
    unit: "years",
    answer: 4,
    answerText: "About 4 years",
    explanation:
      "It was the first fully computer-animated feature film, so much of the technology had to be invented along the way.",
    source: { label: "The Spokesman-Review (1995)", url: "https://www.spokesman.com/stories/1995/nov/22/animated-feature-was-four-years-in-the-making" },
  },
  {
    id: "infinity-war-credits",
    kind: "Movies & music",
    prompt: "Avengers: Infinity War holds the record for the most people credited on a movie. How many?",
    unit: "count",
    countLabel: "people",
    answer: 5109,
    answerText: "5,109 people",
    explanation:
      "The credits run for about 10 minutes. Visual effects alone employed over 2,600 people.",
    source: { label: "Guinness World Records", url: "https://www.guinnessworldrecords.com/world-records/764436-most-credited-individuals-for-a-movie" },
  },

  // ── World records ────────────────────────────────────────────────────
  {
    id: "tallest-man",
    kind: "World records",
    prompt: "How tall was the tallest man ever, in meters?",
    unit: "meters",
    answer: 2.72,
    answerText: "2.72 meters",
    explanation:
      "Robert Wadlow of Illinois was 2.72 m (8 ft 11 in) when last measured in 1940. He was still growing when he died at 22.",
    source: { label: "Guinness World Records", url: "https://www.guinnessworldrecords.com/world-records/tallest-man-ever" },
  },
  {
    id: "oldest-person",
    kind: "World records",
    prompt: "How old was the oldest person ever, in years?",
    unit: "years",
    answer: 122.45,
    answerText: "122 years and 164 days",
    explanation:
      "Jeanne Calment of France was born in 1875 and died in 1997. As a teenager she met Vincent van Gogh, who came into her family's shop.",
    source: { label: "Guinness World Records", url: "https://guinnessworldrecords.com/world-records/oldest-person" },
  },
  {
    id: "longest-fingernails",
    kind: "World records",
    prompt: "What's the record for the longest fingernails ever, on both hands added together, in meters?",
    unit: "meters",
    answer: 13.07,
    answerText: "About 13 meters",
    explanation:
      "Diana Armstrong of Minnesota stopped cutting her nails in 1997. By 2022 they added up to 13.07 m (42 ft 10 in), longer than a city bus.",
    source: { label: "Guinness World Records", url: "https://www.guinnessworldrecords.com/world-records/longest-fingernails-female-ever" },
  },
  {
    id: "highest-skydive",
    kind: "World records",
    prompt: "How high was the highest skydive ever, in kilometers?",
    unit: "km",
    answer: 41.4,
    answerText: "About 41.4 km",
    explanation:
      "In 2014, Google executive Alan Eustace was lifted by a helium balloon to 41,422 m (about 136,000 ft) over New Mexico, then jumped. He fell faster than the speed of sound.",
    source: { label: "Guinness World Records", url: "https://www.guinnessworldrecords.com/world-records/107938-highest-freefall-parachute-jump" },
  },
  {
    id: "oldest-cat",
    kind: "World records",
    prompt: "How old was the oldest cat ever, in years?",
    unit: "years",
    answer: 38,
    answerText: "38 years",
    explanation:
      "Creme Puff lived in Austin, Texas, from 1967 to 2005. A typical indoor cat lives about 12 to 18 years.",
    source: { label: "Guinness World Records", url: "https://guinnessworldrecords.com/world-records/oldest-cat-ever" },
  },
  {
    id: "longest-spaceflight",
    kind: "World records",
    prompt: "What's the longest any person has spent in space in one trip, in days?",
    unit: "count",
    countLabel: "days",
    answer: 437,
    answerText: "About 437 days",
    explanation:
      "Russian doctor Valeri Polyakov stayed aboard the Mir space station from January 1994 to March 1995, partly to show people could survive a trip to Mars.",
    source: { label: "Guinness World Records", url: "https://www.guinnessworldrecords.com/world-records/66119-longest-manned-spaceflight" },
  },
  {
    id: "most-expensive-painting",
    kind: "World records",
    prompt: "What's the most anyone has paid for a painting at auction, in dollars?",
    unit: "dollars",
    answer: 450312500,
    answerText: "About $450 million",
    explanation:
      "Leonardo da Vinci's Salvator Mundi sold at Christie's in New York in 2017. In 1958 it had sold for £45, when people thought it was a copy.",
    source: { label: "Guinness World Records", url: "https://www.guinnessworldrecords.com/world-records/62456-most-expensive-painting-sold-at-auction" },
  },
  {
    id: "tallest-dog",
    kind: "World records",
    prompt: "How tall was the tallest dog ever (at the shoulder), in meters?",
    unit: "meters",
    answer: 1.118,
    answerText: "About 1.12 meters",
    explanation:
      "Zeus, a Great Dane from Michigan, measured 1.118 m (44 in) at the shoulder in 2011. Standing on his hind legs, he was over 2 m tall.",
    source: { label: "Guinness World Records", url: "https://guinnessworldrecords.com/world-records/tallest-dog-ever" },
  },
  {
    id: "longest-hiccups",
    kind: "World records",
    prompt: "What's the longest anyone has had the hiccups, in years?",
    unit: "years",
    answer: 68,
    answerText: "68 years",
    explanation:
      "Charles Osborne of Iowa started hiccuping in 1922 while lifting a hog, and stopped in 1990: an estimated 430 million hiccups.",
    source: { label: "Smithsonian Magazine", url: "https://www.smithsonianmag.com/history/the-curious-case-of-charles-osborne-who-hiccuped-for-68-years-straight-180980232/" },
  },

  // ── The cost of things ───────────────────────────────────────────────
  {
    id: "penny-cost",
    kind: "Cost of things",
    prompt: "In 2024, how much did it cost the US Mint to make one penny, in cents?",
    unit: "count",
    countLabel: "cents",
    answer: 3.69,
    answerText: "About 3.7 cents",
    explanation:
      "Every penny cost almost 4 times what it was worth. Nickels were even worse, at about 13.8 cents each. The US stopped making pennies in 2025.",
    source: { label: "CoinNews, from the US Mint's 2024 annual report", url: "https://www.coinnews.net/2025/02/10/penny-costs-3-69-cents-to-make-in-2024/" },
  },
  {
    id: "hundred-bill-cost",
    kind: "Cost of things",
    prompt: "How much does it cost to print a $100 bill, in cents?",
    unit: "count",
    countLabel: "cents",
    answer: 11.3,
    answerText: "About 11 cents",
    explanation:
      "That's for paper, ink, labor and overhead in 2025. A $1 bill costs about 4 cents. The $100 costs more because of its security features, like the 3D ribbon.",
    source: { label: "Federal Reserve", url: "https://federalreserve.gov/faqs/currency_12771.htm" },
  },
  {
    id: "alaska-price",
    kind: "Cost of things",
    prompt: "How much did the US pay Russia for Alaska in 1867, in dollars?",
    unit: "dollars",
    answer: 7200000,
    answerText: "$7.2 million",
    explanation:
      "That's less than 2 cents an acre for nearly 600,000 square miles. Critics called it \"Seward's Folly\" after the Secretary of State who arranged it.",
    source: { label: "National Archives", url: "https://archives.gov/milestone-documents/check-for-the-purchase-of-alaska" },
  },
  {
    id: "louisiana-purchase-price",
    kind: "Cost of things",
    prompt: "How much did the US pay France for the Louisiana Purchase in 1803, in dollars?",
    unit: "dollars",
    answer: 15000000,
    answerText: "$15 million",
    explanation:
      "About 4 cents an acre. It doubled the size of the country, adding land that became all or part of 15 states.",
    source: { label: "National Archives", url: "https://www.archives.gov/milestone-documents/louisiana-purchase-treaty" },
  },
  {
    id: "model-t-price",
    kind: "Cost of things",
    prompt: "How much did a new Ford Model T cost in 1925, in dollars?",
    unit: "dollars",
    answer: 260,
    answerText: "$260",
    explanation:
      "That was for the basic Runabout. In 1909 it cost $825; mass production on the assembly line kept pushing the price down.",
    source: { label: "FordModelT.net, original prices", url: "https://www.fordmodelt.net/model-t-ford-prices.htm" },
  },
  {
    id: "boeing-747-price",
    kind: "Cost of things",
    prompt: "What was the list price of a new Boeing 747-8 jumbo jet, in dollars?",
    unit: "dollars",
    answer: 378500000,
    answerText: "About $380 million",
    explanation:
      "That was Boeing's 2017 list price. Airlines usually negotiate big discounts. Boeing built its last 747 in 2023.",
    source: { label: "24/7 Wall St., Boeing list prices (2017)", url: "https://247wallst.com/aerospace-defense/2017/01/02/heres-the-list-price-of-all-boeings-commercial-airplanes/" },
  },
  {
    id: "f35-price",
    kind: "Cost of things",
    prompt: "How much does one F-35A fighter jet cost, in dollars?",
    unit: "dollars",
    answer: 92000000,
    answerText: "About $92 million",
    explanation:
      "That's the average for the jets ordered in 2025, including the engine. Flying and maintaining one over its lifetime costs far more.",
    source: { label: "Air & Space Forces Magazine", url: "https://www.airandspaceforces.com/what-an-f-35-costs-right-now-variants-2026/" },
  },
  {
    id: "f1-car-cost",
    kind: "Cost of things",
    prompt: "Roughly how much does it cost to build one Formula 1 car, not counting research and development, in dollars?",
    unit: "dollars",
    answer: 20600000,
    answerText: "About $20 million",
    explanation:
      "Most of it is the hybrid engine (power unit), at around $18 million. The front wing alone costs about $140,000.",
    source: { label: "Motor Sport Magazine", url: "https://www.motorsportmagazine.com/articles/single-seaters/f1/how-much-does-an-f1-car-cost" },
  },
  {
    id: "raising-child-cost",
    kind: "Cost of things",
    prompt: "How much does a middle-income US family spend raising a child through age 17, in dollars?",
    unit: "dollars",
    answer: 310605,
    answerText: "About $310,000",
    explanation:
      "That's the Brookings Institution's 2022 estimate, updating a government figure for inflation. It doesn't include college.",
    source: { label: "Brookings estimate, via News4JAX", url: "https://www.news4jax.com/money/2022/08/31/it-now-costs-more-than-300000-to-raise-a-child-analysis-states" },
  },
  {
    id: "wedding-cost",
    kind: "Cost of things",
    prompt: "How much did the average US wedding cost in 2024, in dollars?",
    unit: "dollars",
    answer: 33000,
    answerText: "About $33,000",
    explanation:
      "The venue is usually the biggest single cost. Averages are pulled up by expensive weddings, so the typical couple spends less.",
    source: { label: "The Knot 2025 Real Weddings Study, via Fox Business", url: "https://www.foxbusiness.com/lifestyle/wedding-season-here-how-much-one-cost-2025" },
  },
  {
    id: "first-iphone-price",
    kind: "Cost of things",
    prompt: "How much did the first iPhone cost when it came out in 2007, in dollars?",
    unit: "dollars",
    answer: 499,
    answerText: "$499",
    explanation:
      "That was the 4GB model; the 8GB model was $599. It also needed a 2-year AT&T contract.",
    source: { label: "Apple, June 2007 press release", url: "https://www.apple.com/newsroom/2007/06/28iPhone-Premieres-This-Friday-Night-at-Apple-Retail-Stores/" },
  },
  {
    id: "halloween-spending",
    kind: "Cost of things",
    prompt: "How much did Americans spend on Halloween in 2025, in dollars?",
    unit: "dollars",
    answer: 13100000000,
    answerText: "About $13.1 billion",
    explanation:
      "A record, at about $114 per person, on candy, costumes and decorations. Even pet costumes are a sizable chunk.",
    source: { label: "National Retail Federation", url: "https://nrf.com/media-center/press-releases/nrf-consumer-survey-finds-halloween-spending-to-reach-record-13-1-billion" },
  },
  {
    id: "nasa-budget-share",
    kind: "Cost of things",
    prompt: "What percent of US federal spending goes to NASA?",
    unit: "percent",
    answer: 0.35,
    answerText: "About 0.35%",
    explanation:
      "About 35 cents of every $100. Polls find Americans guess far higher, often a quarter of the budget. At the height of the Apollo program in 1966, it was over 4%.",
    source: { label: "The Planetary Society", url: "https://www.planetary.org/space-policy/nasa-budget" },
  },
  {
    id: "super-bowl-ad-cost",
    kind: "Cost of things",
    prompt: "How much did a 30-second ad during the 2026 Super Bowl cost, in dollars?",
    unit: "dollars",
    answer: 8000000,
    answerText: "About $8 million",
    explanation:
      "That's over $260,000 a second, before paying to make the ad itself. In the first Super Bowl in 1967, 30 seconds cost about $40,000.",
    source: { label: "eMarketer", url: "https://www.emarketer.com/content/super-bowl-ads-will-reportedly-cost-8-million-per-30-second-slot" },
  },
  {
    id: "insulin-cost",
    kind: "Cost of things",
    prompt: "A 2018 study estimated what it costs to make a vial of modern insulin like Humalog, including a fair profit. How much, in dollars?",
    unit: "dollars",
    answer: 7,
    answerText: "About $7",
    explanation:
      "The study put a vial of insulin lispro at roughly $6.50 to $8.90. At the time, US list prices for a vial ran to hundreds of dollars.",
    source: { label: "BMJ Global Health (2018)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6157569" },
  },
  // ── More questions (batch 2) ─────────────────────────────────────────
  {
    id: "paper-fold-42",
    kind: "Exponential",
    prompt: "If you could fold a normal sheet of paper in half 42 times, how thick would the stack be, in kilometers?",
    unit: "km",
    answer: 440000,
    answerText: "About 440,000 km",
    explanation:
      "Each fold doubles the thickness. A sheet is about 0.1 mm thick, and 2⁴² is about 4.4 trillion, so the stack would be about 440,000 km: farther than the Moon, which is about 384,000 km away.",
    source: { label: "Wikipedia, Paper folding", url: "https://en.wikipedia.org/wiki/Paper_folding" },
  },
  {
    id: "ancestors-30-gen",
    kind: "Exponential",
    prompt: "Everyone has 2 parents, 4 grandparents and 8 great-grandparents. On paper, how many ancestors do you have 30 generations back?",
    unit: "count",
    countLabel: "ancestors",
    answer: 1073741824,
    answerText: "About 1.07 billion",
    explanation:
      "It doubles every generation: 2³⁰ is 1,073,741,824. Thirty generations is roughly 750 to 900 years, when far fewer people were alive, so in reality the same people fill many of those slots.",
    source: { label: "Wikipedia, Pedigree collapse", url: "https://en.wikipedia.org/wiki/Pedigree_collapse" },
  },
  {
    id: "birthday-problem",
    kind: "Exponential",
    prompt: "How many people need to be in a room for there to be a 50% chance that two of them share a birthday?",
    unit: "count",
    countLabel: "people",
    answer: 23,
    answerText: "23 people",
    explanation:
      "It sounds like it should take about 183, but what matters is the number of pairs. 23 people make 253 pairs, and each pair is another chance at a match. With 70 people the chance is over 99.9%.",
    source: { label: "Wikipedia, Birthday problem", url: "https://en.wikipedia.org/wiki/Birthday_problem" },
  },
  {
    id: "bacteria-jar",
    kind: "Exponential",
    prompt: "Bacteria in a jar double every minute, and the jar is full after 60 minutes. After how many minutes is it half full?",
    unit: "minutes",
    answer: 59,
    answerText: "59 minutes",
    explanation:
      "Because they double every minute, the jar goes from half full to full in the last minute. At 55 minutes it's only about 3% full, which is why exponential growth catches people off guard.",
    source: { label: "Wikipedia, Exponential growth", url: "https://en.wikipedia.org/wiki/Exponential_growth" },
  },
  {
    id: "double-at-7",
    kind: "Compounding",
    prompt: "If an investment grows 7% a year, how many years does it take to double?",
    unit: "years",
    answer: 10.2,
    answerText: "About 10 years",
    explanation:
      "The rule of 72: divide 72 by the growth rate to get the doubling time, so 72 ÷ 7 ≈ 10. The exact answer is 10.2 years. At 7% for 40 years, money doubles 4 times and grows about 15-fold.",
    source: { label: "Wikipedia, Rule of 72", url: "https://en.wikipedia.org/wiki/Rule_of_72" },
  },
  {
    id: "sp500-1980",
    kind: "Compounding",
    prompt: "$1,000 invested in the S&P 500 at the start of 1980, with dividends reinvested, grew to how much by the end of 2025, in dollars?",
    unit: "dollars",
    answer: 192000,
    answerText: "About $192,000",
    explanation:
      "That's about 12% a year, compounded for 46 years. Each $1 became about $192, though inflation means it buys about a quarter of what it did in 1980.",
    source: { label: "Official Data, S&P 500 since 1980", url: "https://www.officialdata.org/us/stocks/s-p-500/1980" },
  },
  {
    id: "coin-50-heads",
    kind: "Bell curve",
    prompt: "If you flip a fair coin 100 times, what's the chance of getting exactly 50 heads?",
    unit: "percent",
    answer: 8,
    answerText: "About 8%",
    explanation:
      "50 is the single most likely result, but there are 101 possible results and many are close to it. You get between 40 and 60 heads about 96% of the time.",
    source: { label: "Wikipedia, Binomial distribution", url: "https://en.wikipedia.org/wiki/Binomial_distribution" },
  },
  {
    id: "tax-top-1",
    kind: "Skewed",
    prompt: "What percent of all US federal income tax is paid by the top 1% of earners?",
    unit: "percent",
    answer: 38.4,
    answerText: "About 38%",
    explanation:
      "In tax year 2023, the top 1% (incomes above about $676,000) earned about 21% of all income but paid 38% of federal income tax.",
    source: { label: "National Taxpayers Union Foundation, tax year 2023", url: "https://www.ntu.org/foundation/detail/who-pays-income-taxes-tax-year-2023" },
  },
  {
    id: "tweets-top-10",
    kind: "Skewed",
    prompt: "What percent of tweets by US adults come from the most active 10% of users?",
    unit: "percent",
    answer: 80,
    answerText: "About 80%",
    explanation:
      "Pew found the most active 10% tweeted a median of 138 times a month. The typical user tweeted twice a month.",
    source: { label: "Pew Research Center (2019)", url: "https://www.pewresearch.org/internet/2019/04/24/sizing-up-twitter-users/" },
  },
  {
    id: "tracks-under-1000",
    kind: "Skewed",
    prompt: "About 184 million songs were on streaming services in 2023. What percent were played 1,000 times or fewer that year?",
    unit: "percent",
    answer: 86,
    answerText: "About 86%",
    explanation:
      "158 million tracks got 1,000 plays or fewer, and 45 million weren't played at all. A tiny share of songs gets almost all the listening.",
    source: { label: "Music Business Worldwide, via Luminate", url: "https://www.musicbusinessworldwide.com/158-million-tracks-1000-plays-on-streaming-services/" },
  },
  {
    id: "us-passports",
    kind: "Everyday stats",
    prompt: "What percent of Americans have a valid passport?",
    unit: "percent",
    answer: 50,
    answerText: "About half",
    explanation:
      "There are about 190 million valid US passports and passport cards.",
    source: { label: "Rustic Pathways, using State Department figures", url: "https://rusticpathways.com/blog/how-many-americans-have-a-passport" },
  },
  {
    id: "words-per-day",
    kind: "Everyday stats",
    prompt: "Researchers recorded people's conversations through the day. How many words did the average person speak per day?",
    unit: "count",
    countLabel: "words",
    answer: 16000,
    answerText: "About 16,000 words",
    explanation:
      "Women and men both averaged about 16,000 words a day, busting the myth that women talk far more.",
    source: { label: "NPR, on Mehl et al. in Science (2007)", url: "https://www.npr.org/2007/07/05/11762186/study-men-talk-just-as-much-as-women" },
  },
  {
    id: "youtube-uploads",
    kind: "Everyday stats",
    prompt: "How many hours of video are uploaded to YouTube every minute?",
    unit: "hours",
    answer: 500,
    answerText: "About 500 hours",
    explanation:
      "That's about 30,000 hours of new video every hour. Watching one day's uploads would take you over 80 years.",
    source: { label: "Tubefilter, YouTube figures (2019)", url: "https://www.tubefilter.com/2019/05/07/number-hours-video-uploaded-to-youtube-per-minute/" },
  },
  {
    id: "coastal-counties",
    kind: "Everyday stats",
    prompt: "What percent of Americans live in a coastal county (including the Great Lakes)?",
    unit: "percent",
    answer: 40,
    answerText: "About 40%",
    explanation:
      "About 127 million people. Coastal counties cover only about a tenth of the US land area outside Alaska, so they're over five times as crowded as the country overall.",
    source: { label: "NOAA", url: "https://oceanservice.noaa.gov/facts/population.html" },
  },
  {
    id: "sliced-bread",
    kind: "History",
    prompt: "In what year was sliced bread first sold?",
    unit: "year",
    answer: 1928,
    answerText: "1928",
    explanation:
      "Otto Rohwedder's slicing machine went to work at a bakery in Chillicothe, Missouri, on July 7, 1928. Before that, \"the greatest thing since sliced bread\" had no meaning.",
    source: { label: "Time", url: "https://time.com/3946461/sliced-bread-history/" },
  },
  {
    id: "hundred-years-war",
    kind: "History",
    prompt: "How many years did the Hundred Years' War between England and France last?",
    unit: "years",
    answer: 116,
    answerText: "116 years",
    explanation:
      "It ran from 1337 to 1453, with long truces in between. Joan of Arc fought in it and died in 1431, more than 20 years before it ended.",
    source: { label: "Wikipedia, Hundred Years' War", url: "https://en.wikipedia.org/wiki/Hundred_Years%27_War" },
  },
  {
    id: "eiffel-tower",
    kind: "History",
    prompt: "In what year was the Eiffel Tower completed?",
    unit: "year",
    answer: 1889,
    answerText: "1889",
    explanation:
      "It was built for the 1889 World's Fair, marking 100 years since the French Revolution. It was meant to come down after 20 years but was kept as a radio tower.",
    source: { label: "Wikipedia, Eiffel Tower", url: "https://en.wikipedia.org/wiki/Eiffel_Tower" },
  },
  {
    id: "women-vote-first",
    kind: "History",
    prompt: "In what year did New Zealand become the first country to give all women the vote in national elections?",
    unit: "year",
    answer: 1893,
    answerText: "1893",
    explanation:
      "New Zealand women voted in the 1893 general election. US women won the vote nationally in 1920, the UK fully in 1928, and Switzerland not until 1971.",
    source: { label: "Wikipedia, Women's suffrage", url: "https://en.wikipedia.org/wiki/Women%27s_suffrage" },
  },
  {
    id: "sq-ft-acre",
    kind: "Conversion",
    prompt: "How many square feet are in an acre?",
    unit: "count",
    countLabel: "square feet",
    answer: 43560,
    answerText: "43,560 square feet",
    explanation:
      "An acre was the land a team of oxen could plow in a day: 1 furlong (660 ft) by 1 chain (66 ft). An American football field, end zones included, is about 1.3 acres.",
    source: { label: "Wikipedia, Acre", url: "https://en.wikipedia.org/wiki/Acre" },
  },
  {
    id: "seconds-in-year",
    kind: "Conversion",
    prompt: "How many seconds are in a year?",
    unit: "count",
    countLabel: "seconds",
    answer: 31536000,
    answerText: "About 31.5 million",
    explanation:
      "60 × 60 × 24 × 365 = 31,536,000. A handy shortcut: a year is about π × 10 million seconds.",
    source: { label: "Wikipedia, Year", url: "https://en.wikipedia.org/wiki/Year" },
  },
  {
    id: "marathon-record",
    kind: "Sports",
    prompt: "What's the men's marathon world record, in minutes?",
    unit: "minutes",
    answer: 119.5,
    answerText: "1:59:30 (119.5 minutes)",
    explanation:
      "Sabastian Sawe ran 1:59:30 at the 2026 London Marathon, the first sub-2-hour marathon in a race. That's an average of about 4:34 per mile for 26.2 miles.",
    source: { label: "Associated Press, via KSL", url: "https://www.ksl.com/article/sports/national/sabastian-sawe-of-kenya-becomes-first-person-to-run-a-sub-2-hour-marathon-to-win-in-london/51488907" },
  },
  {
    id: "nfl-longest-fg",
    kind: "Sports",
    prompt: "What's the longest field goal ever made in an NFL game, in yards?",
    unit: "count",
    countLabel: "yards",
    answer: 68,
    answerText: "68 yards",
    explanation:
      "Cam Little of the Jaguars kicked it against the Raiders on November 2, 2025, breaking Justin Tucker's 66-yarder from 2021. The longest in the playoffs is just 58.",
    source: { label: "Wikipedia, List of longest NFL field goals", url: "https://en.wikipedia.org/wiki/List_of_longest_NFL_field_goals" },
  },
  {
    id: "gretzky-points",
    kind: "Sports",
    prompt: "How many points (goals plus assists) did Wayne Gretzky score in his NHL career?",
    unit: "count",
    countLabel: "points",
    answer: 2857,
    answerText: "2,857 points",
    explanation:
      "894 goals and 1,963 assists. His assists alone would still make him the NHL's all-time points leader.",
    source: { label: "Wikipedia, Wayne Gretzky", url: "https://en.wikipedia.org/wiki/Wayne_Gretzky" },
  },
  {
    id: "eras-tour-gross",
    kind: "Movies & music",
    prompt: "How much did Taylor Swift's Eras Tour gross, in dollars?",
    unit: "dollars",
    answer: 2077618725,
    answerText: "About $2.1 billion",
    explanation:
      "Over 149 shows in 51 stadiums in 2023 and 2024, it became the first tour to pass $2 billion, more than double the previous record.",
    source: { label: "Guinness World Records", url: "https://guinnessworldrecords.com/world-records/69631-highest-grossing-music-tour" },
  },
  {
    id: "beatles-no1s",
    kind: "Movies & music",
    prompt: "How many Beatles songs reached No. 1 on the Billboard Hot 100?",
    unit: "count",
    countLabel: "songs",
    answer: 20,
    answerText: "20 songs",
    explanation:
      "The most of any act, all between 1964 and 1970. Mariah Carey is next with 19. In April 1964 the Beatles held the top 5 spots at once.",
    source: { label: "Wikipedia, Artists with the most number-ones on the Billboard Hot 100", url: "https://en.wikipedia.org/wiki/List_of_artists_by_number_of_Billboard_Hot_100_number-one_singles" },
  },
  {
    id: "hot-dog-record",
    kind: "World records",
    prompt: "What's the most hot dogs (with buns) anyone has eaten in 10 minutes?",
    unit: "count",
    countLabel: "hot dogs",
    answer: 76,
    answerText: "76 hot dogs",
    explanation:
      "Joey Chestnut set the record at the 2021 Nathan's contest on Coney Island. The women's record is 51, by Miki Sudo in 2024.",
    source: { label: "Sports Illustrated", url: "https://www.si.com/more-sports/what-the-all-time-nathan-hot-dog-eating-contest-record" },
  },
  {
    id: "burj-khalifa",
    kind: "World records",
    prompt: "How tall is the Burj Khalifa, the world's tallest building, in meters?",
    unit: "meters",
    answer: 828,
    answerText: "828 meters",
    explanation:
      "About 2,717 feet, more than twice the Empire State Building. It has held the record since it opened in Dubai in 2010.",
    source: { label: "Wikipedia, Burj Khalifa", url: "https://en.wikipedia.org/wiki/Burj_Khalifa" },
  },
  {
    id: "kola-borehole",
    kind: "World records",
    prompt: "How deep is the deepest hole ever drilled, in kilometers?",
    unit: "km",
    answer: 12.3,
    answerText: "About 12.3 km",
    explanation:
      "The Kola Superdeep Borehole in Russia reached 12,262 meters in 1989 and is only about 23 cm wide. That's deeper than the ocean is anywhere, but only about a third of the way through Earth's crust there.",
    source: { label: "Wikipedia, Kola Superdeep Borehole", url: "https://en.wikipedia.org/wiki/Kola_Superdeep_Borehole" },
  },
  {
    id: "breath-hold",
    kind: "World records",
    prompt: "What's the longest anyone has held their breath underwater, in minutes?",
    unit: "minutes",
    answer: 29,
    answerText: "About 29 minutes",
    explanation:
      "Croatian freediver Vitomir Maričić held his breath for 29 minutes 3 seconds in 2025, after breathing pure oxygen beforehand.",
    source: { label: "Guinness World Records", url: "https://guinnessworldrecords.com/news/2025/9/freediver-holds-breath-underwater-for-almost-half-an-hour-to-smash-iconic-record" },
  },
  {
    id: "jwst-cost",
    kind: "Cost of things",
    prompt: "How much did NASA spend on the James Webb Space Telescope, in dollars?",
    unit: "dollars",
    answer: 9700000000,
    answerText: "About $9.7 billion",
    explanation:
      "About $9.7 billion over 24 years of building and the first 5 years of operations. It launched in 2021, years late and far over its early budget.",
    source: { label: "The Planetary Society", url: "https://www.planetary.org/articles/cost-of-the-jwst" },
  },
];

export const QUESTION_COUNT = QUESTIONS.length;
export const BY_ID: ReadonlyMap<string, Question> = new Map(QUESTIONS.map((q) => [q.id, q]));
