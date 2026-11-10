// Ballpark questions. Shared by the browser (practice mode) and the room server (multiplayer).
// Keep this file free of browser-only code: the Worker imports it too.
import type { PickKind } from "./pickers";

/** What kind of number the answer is. Decides how the guess box looks and how closeness is scored. */
export type Unit = "percent" | "dollars" | "count" | "times" | "km" | "years" | "meters" | "minutes" | "hours" | "year" | "ordinal";

/** The kind of intuition the question tests. Shown as a tag after the answer is revealed. */
export type Kind = "Bell curve" | "Skewed" | "Everyday stats" | "Compounding" | "Exponential" | "History" | "Conversion";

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
    id: "iq-130",
    kind: "Bell curve",
    prompt: "IQ scores average 100. What percent of people have an IQ above 130?",
    unit: "percent",
    answer: 2.3,
    answerText: "About 2.3%",
    explanation:
      "IQ tests are designed so scores follow a bell curve with a standard deviation of 15. 130 is two standard deviations above average, and only about 2.3% of people are that far out.",
    source: { label: "Normal distribution: the 68–95–99.7 rule", url: "https://en.wikipedia.org/wiki/68%E2%80%9395%E2%80%9399.7_rule" },
  },
  {
    id: "men-six-feet",
    kind: "Bell curve",
    prompt: "What percent of US men are 6'0\" or taller?",
    unit: "percent",
    answer: 14,
    answerText: "About 14%",
    explanation:
      "The average US man is 5'9\", and 90% are under 6'1\". Six feet sounds ordinary because tall men are over-represented in films, sports and dating profiles, but only about 1 in 7 men reach it.",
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

  // ── Compound interest ────────────────────────────────────────────────
  {
    id: "invest-10k",
    kind: "Compounding",
    prompt: "You invest $10,000 at 7% a year and leave it alone for 40 years. How much do you end up with, in dollars?",
    unit: "dollars",
    answer: 149745,
    answerText: "About $150,000",
    explanation:
      "At 7% a year, money doubles about every 10 years (the rule of 72: 72 ÷ 7 ≈ 10). Forty years is four doublings: $10,000 → $20,000 → $40,000 → $80,000 → $160,000.",
    source: { label: "Calculation: $10,000 × 1.07⁴⁰", url: "https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator" },
  },
  {
    id: "credit-card",
    kind: "Compounding",
    prompt: "You leave $5,000 unpaid on a credit card at 24% interest (charged monthly) for 5 years. How much do you owe, in dollars?",
    unit: "dollars",
    answer: 16405,
    answerText: "About $16,400",
    explanation:
      "24% a year is 2% a month, compounded 60 times. That's more than triple what you borrowed, which is why credit card debt grows so fast when it's left alone.",
    source: { label: "Calculation: $5,000 × 1.02⁶⁰", url: "https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator" },
  },
  {
    id: "start-early",
    kind: "Compounding",
    prompt:
      "Alex invests $5,000 a year from age 25 to 65. Sam invests the same from 35 to 65. Both earn 7% a year. How many times more money does Alex end up with (for example, 1.5)?",
    unit: "times",
    answer: 2.1,
    answerText: "About 2.1 times",
    explanation:
      "Alex ends with about $1.07 million and Sam about $505,000. Alex only put in 33% more money, but the early contributions had an extra 10 years, one more doubling, to grow.",
    source: { label: "Calculation: annual contributions at 7%", url: "https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator" },
  },
  {
    id: "fee-cost",
    kind: "Compounding",
    prompt:
      "Your investments earn 7% a year, but you pay a 1% annual fee. Over 40 years, what percent of your final balance does the fee cost you?",
    unit: "percent",
    answer: 31,
    answerText: "About 31%",
    explanation:
      "The fee compounds too. Growing at 6% instead of 7% for 40 years leaves you with about 69% of what you'd otherwise have, so a \"1%\" fee takes almost a third.",
    source: { label: "Calculation: (1.06 ÷ 1.07)⁴⁰", url: "https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator" },
  },
  {
    id: "inflation",
    kind: "Compounding",
    prompt: "With 3% inflation a year, what will $100 buy in 30 years, in today's dollars?",
    unit: "dollars",
    answer: 41.2,
    answerText: "About $41",
    explanation:
      "At 3% a year, prices double about every 24 years (72 ÷ 3). After 30 years, everything costs about 2.4 times as much, so $100 buys what $41 buys today.",
    source: { label: "Calculation: $100 ÷ 1.03³⁰", url: "https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator" },
  },

  // ── Exponential surprises ────────────────────────────────────────────
  {
    id: "quake-energy",
    kind: "Exponential",
    prompt: "A magnitude 7 earthquake releases how many times more energy than a magnitude 5?",
    unit: "times",
    answer: 1000,
    answerText: "About 1,000 times",
    explanation:
      "Each whole step on the magnitude scale releases about 32 times more energy. Two steps is about 32 × 32 ≈ 1,000.",
    source: { label: "USGS, earthquake magnitude and energy", url: "https://www.usgs.gov/programs/earthquake-hazards/earthquake-magnitude-energy-release-and-shaking-intensity" },
  },
  {
    id: "penny-doubling",
    kind: "Exponential",
    prompt: "You have 1 cent on day 1 and double it every day. How much do you have on day 30, in dollars?",
    unit: "dollars",
    answer: 5368709,
    answerText: "About $5.4 million",
    explanation:
      "Day 30 is 29 doublings of a penny: 2²⁹ cents. Most of the growth happens at the very end: on day 20 you have only about $5,000.",
    source: { label: "Calculation: $0.01 × 2²⁹", url: "https://en.wikipedia.org/wiki/Exponential_growth" },
  },
  {
    id: "paper-fold",
    kind: "Exponential",
    prompt: "If you could fold a sheet of paper (0.1 mm thick) in half 42 times, how thick would it be, in kilometers?",
    unit: "km",
    answer: 439805,
    answerText: "About 440,000 km",
    explanation:
      "Each fold doubles the thickness, so 42 folds multiply it by 2⁴², about 4.4 trillion. That's farther than the Moon, which is about 384,000 km away.",
    source: { label: "Calculation: 0.1 mm × 2⁴²", url: "https://en.wikipedia.org/wiki/Exponential_growth" },
  },
  {
    id: "billion-seconds",
    kind: "Exponential",
    prompt: "If you earned $1 every second, nonstop, how long would it take to make $1 billion, in years?",
    unit: "years",
    answer: 31.7,
    answerText: "About 32 years",
    explanation:
      "A million seconds is under 12 days, but a billion seconds is nearly 32 years. Millions and billions sound alike, but a billion is a thousand times bigger.",
    source: { label: "Calculation: 1,000,000,000 seconds", url: "https://en.wikipedia.org/wiki/Orders_of_magnitude_(time)" },
  },
  {
    id: "sun-basketball",
    kind: "Exponential",
    prompt: "If the Sun were the size of a basketball, how far away would Earth be, in meters?",
    unit: "meters",
    answer: 26,
    answerText: "About 26 meters",
    explanation:
      "At that scale, Earth would be a peppercorn about 2 mm across, 26 meters away. Space is mostly empty: textbook diagrams squash the distances so everything fits on the page.",
    source: { label: "NASA, Sun facts", url: "https://science.nasa.gov/sun/facts/" },
  },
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
];

export const QUESTION_COUNT = QUESTIONS.length;
export const BY_ID: ReadonlyMap<string, Question> = new Map(QUESTIONS.map((q) => [q.id, q]));
