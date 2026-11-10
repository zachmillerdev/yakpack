// Questions whose numbers are picked at random and whose answer is worked out with a formula: compound
// interest, bell curves, exponential growth and so on. Each one replaced a fixed question, and each
// comes up about as often as any one fixed question.
// Shared by practice mode and the room server: keep it free of browser-only code.
import { formatValue } from "./scoring";
import { about, choose, normalCdf, num, parseParams, roundPercent, roundSig, sup, type Template } from "./template";

type FormulaTemplate = Omit<Template, "share">;

const CALCULATOR = { url: "https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator" };
const dollars = (v: number) => formatValue(v, "dollars");
const range = (from: number, to: number, step = 1) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
const inSet = (v: number, xs: readonly number[]) => xs.includes(v);

// ── Bell curves ─────────────────────────────────────────────────────────

const IQ_THRESHOLDS = [70, 75, 80, 85, 90, 95, 105, 110, 115, 120, 125, 130, 135, 140];

const iq: FormulaTemplate = {
  // A positive number means "above X", negative means "below X".
  prefix: "iq:",
  random: (rand) => String(choose(rand, IQ_THRESHOLDS) * (rand() < 0.5 ? 1 : -1)),
  build: (param, id) => {
    const t = Number(param);
    if (!IQ_THRESHOLDS.includes(Math.abs(t))) return undefined;
    const above = t > 0;
    const x = Math.abs(t);
    const z = (x - 100) / 15;
    const answer = roundPercent(100 * (above ? 1 - normalCdf(z) : normalCdf(z)));
    const sds = Math.abs(z);
    const sdText = Number.isInteger(sds) ? `${sds} standard deviation${sds === 1 ? "" : "s"}` : `about ${sds.toFixed(1)} standard deviations`;
    return {
      id,
      kind: "Bell curve",
      prompt: `IQ scores average 100. What percent of people have an IQ ${above ? "above" : "below"} ${x}?`,
      unit: "percent",
      answer,
      answerText: `About ${answer}%`,
      explanation: `IQ tests are designed so scores follow a bell curve with a standard deviation of 15. ${x} is ${sdText} ${x > 100 ? "above" : "below"} the average. About 68% of people are within 1 standard deviation (85 to 115) and 95% within 2 (70 to 130).`,
      source: { label: "Normal distribution: the 68–95–99.7 rule", url: "https://en.wikipedia.org/wiki/68%E2%80%9395%E2%80%9399.7_rule" },
    };
  },
};

/** US adults 20 and over, CDC 2021–2023: average height and spread (fitted to the published percentiles), in inches. */
const HEIGHTS = {
  men: { mean: 68.9, sd: 2.98, thresholds: [64, 65, 66, 67, 68, 70, 71, 72, 73, 74, 75] },
  women: { mean: 63.5, sd: 2.74, thresholds: [59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69] },
} as const;
const feet = (inches: number) => `${Math.floor(inches / 12)}'${inches % 12}"`;

const height: FormulaTemplate = {
  // "men_72_up" or "women_61_down"
  prefix: "height:",
  random: (rand) => {
    const sex = rand() < 0.5 ? "men" : "women";
    return `${sex}_${choose(rand, HEIGHTS[sex].thresholds)}_${rand() < 0.5 ? "up" : "down"}`;
  },
  build: (param, id) => {
    const [sex, inchText, dir] = param.split("_");
    if ((sex !== "men" && sex !== "women") || (dir !== "up" && dir !== "down")) return undefined;
    const h = HEIGHTS[sex];
    const inches = Number(inchText);
    if (!(h.thresholds as readonly number[]).includes(inches)) return undefined;
    const below = normalCdf((inches - h.mean) / h.sd);
    const answer = roundPercent(100 * (dir === "up" ? 1 - below : below));
    const avg = sex === "men" ? `5'9"` : `5'3½"`;
    return {
      id,
      kind: "Bell curve",
      prompt: `What percent of US ${sex} are ${dir === "up" ? `${feet(inches)} or taller` : `shorter than ${feet(inches)}`}?`,
      unit: "percent",
      answer,
      answerText: `About ${answer}%`,
      explanation: `The average US ${sex === "men" ? "man" : "woman"} is ${avg}, and heights follow a bell curve: about 2 in 3 ${sex} are within ${sex === "men" ? "3 inches" : "2¾ inches"} of average, and 95% within twice that.`,
      source: { label: "CDC anthropometric reference data, 2021–2023", url: "https://stacks.cdc.gov/view/cdc/174595/cdc_174595_DS1.pdf" },
    };
  },
};

// ── Scale of the solar system ───────────────────────────────────────────

/** Average distance from the Sun, in astronomical units (Earth = 1). */
const PLANETS: Record<string, number> = {
  Mercury: 0.39,
  Venus: 0.72,
  Earth: 1,
  Mars: 1.52,
  Jupiter: 5.2,
  Saturn: 9.54,
  Uranus: 19.2,
  Neptune: 30.1,
};
/** A 24 cm basketball for the 1.39-million-km Sun puts 1 AU (150 million km) about 26 m away. */
const METERS_PER_AU = (0.24 / 1.3927e6) * 1.496e8;

const planet: FormulaTemplate = {
  prefix: "planet:",
  random: (rand) => choose(rand, Object.keys(PLANETS)),
  build: (name, id) => {
    const au = PLANETS[name];
    if (!au) return undefined;
    const meters = au * METERS_PER_AU;
    const answer = meters < 100 ? Math.round(meters) : roundSig(meters, 2);
    return {
      id,
      kind: "Exponential",
      prompt: `If the Sun were the size of a basketball, how far away would ${name} be, in meters?`,
      unit: "meters",
      answer,
      answerText: `About ${formatValue(answer, "meters")}`,
      explanation:
        name === "Earth"
          ? "At that scale, Earth would be a peppercorn about 2 mm across, 26 meters away. Space is mostly empty: textbook diagrams squash the distances so everything fits on the page."
          : `At that scale Earth would be a peppercorn 26 meters away. ${name} orbits ${au < 1 ? `closer in, at about ${Math.round(au * 100)}% of Earth's distance from the Sun` : `about ${num(au, 0)} times farther out than Earth`}. Space is mostly empty: textbook diagrams squash the distances so everything fits on the page.`,
      source: { label: "NASA, Sun facts", url: "https://science.nasa.gov/sun/facts/" },
    };
  },
};

// ── Compound interest ───────────────────────────────────────────────────

const PRINCIPALS = [1000, 5000, 10000, 25000, 50000];
const RATES = range(4, 10);
const YEARS = range(10, 50, 5);

const invest: FormulaTemplate = {
  prefix: "invest:",
  random: (rand) => `${choose(rand, PRINCIPALS)}_${choose(rand, RATES)}_${choose(rand, YEARS)}`,
  build: (param, id) => {
    const p = parseParams(param, 3);
    if (!p || !inSet(p[0], PRINCIPALS) || !inSet(p[1], RATES) || !inSet(p[2], YEARS)) return undefined;
    const [amount, rate, years] = p;
    const answer = amount * (1 + rate / 100) ** years;
    const doubling = 72 / rate;
    return {
      id,
      kind: "Compounding",
      prompt: `You invest ${dollars(amount)} at ${rate}% a year and leave it alone for ${years} years. How much do you end up with, in dollars?`,
      unit: "dollars",
      answer: Math.round(answer),
      answerText: about(answer, "dollars"),
      explanation: `At ${rate}% a year, money doubles about every ${num(doubling)} years (the rule of 72: 72 ÷ ${rate} ≈ ${num(doubling)}). ${years} years is about ${num(years / doubling)} doublings, so the money grows about ${num(answer / amount, answer / amount < 10 ? 1 : 0)} times.`,
      source: { label: `Calculation: ${dollars(amount)} × ${num(1 + rate / 100, 2)}${sup(years)}`, url: CALCULATOR.url },
    };
  },
};

const BALANCES = [1000, 2000, 5000, 10000];
const APRS = [15, 18, 20, 22, 24, 27, 30];
const CARD_YEARS = range(1, 10);

const creditCard: FormulaTemplate = {
  prefix: "card:",
  random: (rand) => `${choose(rand, BALANCES)}_${choose(rand, APRS)}_${choose(rand, CARD_YEARS)}`,
  build: (param, id) => {
    const p = parseParams(param, 3);
    if (!p || !inSet(p[0], BALANCES) || !inSet(p[1], APRS) || !inSet(p[2], CARD_YEARS)) return undefined;
    const [balance, apr, years] = p;
    const monthly = apr / 12;
    const months = years * 12;
    const answer = balance * (1 + monthly / 100) ** months;
    return {
      id,
      kind: "Compounding",
      prompt: `You leave ${dollars(balance)} unpaid on a credit card at ${apr}% interest (charged monthly) for ${years} year${years === 1 ? "" : "s"}. How much do you owe, in dollars?`,
      unit: "dollars",
      answer: Math.round(answer),
      answerText: about(answer, "dollars", 3),
      explanation: `${apr}% a year is ${num(monthly, 2)}% a month, compounded ${months} times. You'd owe about ${num(answer / balance)} times what you borrowed, which is why credit card debt grows so fast when it's left alone.`,
      source: { label: `Calculation: ${dollars(balance)} × ${num(1 + monthly / 100, 4)}${sup(months)}`, url: CALCULATOR.url },
    };
  },
};

const GAPS = [5, 10, 15];
const EARLY_RATES = [5, 6, 7, 8];

const startEarly: FormulaTemplate = {
  prefix: "early:",
  random: (rand) => `${choose(rand, GAPS)}_${choose(rand, EARLY_RATES)}`,
  build: (param, id) => {
    const p = parseParams(param, 2);
    if (!p || !inSet(p[0], GAPS) || !inSet(p[1], EARLY_RATES)) return undefined;
    const [gap, rate] = p;
    const r = rate / 100;
    // $5,000 at the start of each year until 65.
    const saved = (years: number) => 5000 * (((1 + r) ** years - 1) / r) * (1 + r);
    const alex = saved(40);
    const sam = saved(40 - gap);
    const ratio = alex / sam;
    return {
      id,
      kind: "Compounding",
      prompt: `Alex invests $5,000 a year from age 25 to 65. Sam invests the same from ${25 + gap} to 65. Both earn ${rate}% a year. How many times more money does Alex end up with (for example, 1.5)?`,
      unit: "times",
      answer: Math.round(ratio * 100) / 100,
      answerText: `About ${num(ratio)} times`,
      explanation: `Alex ends with about ${dollars(roundSig(alex, 3))} and Sam about ${dollars(roundSig(sam, 3))}. Alex only put in ${Math.round((40 / (40 - gap) - 1) * 100)}% more money, but the early contributions had an extra ${gap} years to grow.`,
      source: { label: `Calculation: $5,000 a year at ${rate}%`, url: CALCULATOR.url },
    };
  },
};

const FEE_RETURNS = [5, 6, 7, 8];
const FEES = [0.25, 0.5, 1, 1.5, 2];
const FEE_YEARS = [20, 30, 40];

const fee: FormulaTemplate = {
  prefix: "fee:",
  random: (rand) => `${choose(rand, FEE_RETURNS)}_${choose(rand, FEES)}_${choose(rand, FEE_YEARS)}`,
  build: (param, id) => {
    const p = parseParams(param, 3);
    if (!p || !inSet(p[0], FEE_RETURNS) || !inSet(p[1], FEES) || !inSet(p[2], FEE_YEARS)) return undefined;
    const [ret, f, years] = p;
    const kept = ((1 + (ret - f) / 100) / (1 + ret / 100)) ** years;
    const answer = roundPercent((1 - kept) * 100);
    return {
      id,
      kind: "Compounding",
      prompt: `Your investments earn ${ret}% a year, but you pay a ${f}% annual fee. Over ${years} years, what percent of your final balance does the fee cost you?`,
      unit: "percent",
      answer,
      answerText: `About ${answer}%`,
      explanation: `The fee compounds too. Growing at ${num(ret - f, 2)}% instead of ${ret}% for ${years} years leaves you with about ${Math.round(kept * 100)}% of what you'd otherwise have.`,
      source: { label: `Calculation: (${num(1 + (ret - f) / 100, 4)} ÷ ${num(1 + ret / 100, 2)})${sup(years)}`, url: CALCULATOR.url },
    };
  },
};

const INFLATION_RATES = [2, 3, 4, 5, 6];
const INFLATION_YEARS = range(10, 50, 10);

const inflation: FormulaTemplate = {
  prefix: "inflation:",
  random: (rand) => `${choose(rand, INFLATION_RATES)}_${choose(rand, INFLATION_YEARS)}`,
  build: (param, id) => {
    const p = parseParams(param, 2);
    if (!p || !inSet(p[0], INFLATION_RATES) || !inSet(p[1], INFLATION_YEARS)) return undefined;
    const [rate, years] = p;
    const growth = (1 + rate / 100) ** years;
    const answer = 100 / growth;
    const shown = answer < 10 ? answer.toFixed(2) : String(Math.round(answer));
    return {
      id,
      kind: "Compounding",
      prompt: `With ${rate}% inflation a year, what will $100 buy in ${years} years, in today's dollars?`,
      unit: "dollars",
      answer: Math.round(answer * 10) / 10,
      answerText: `About $${shown}`,
      explanation: `At ${rate}% a year, prices double about every ${num(72 / rate)} years (72 ÷ ${rate}). After ${years} years, everything costs about ${num(growth)} times as much, so $100 buys what $${shown} buys today.`,
      source: { label: `Calculation: $100 ÷ ${num(1 + rate / 100, 2)}${sup(years)}`, url: CALCULATOR.url },
    };
  },
};

// ── Exponential surprises ───────────────────────────────────────────────

const quake: FormulaTemplate = {
  // "7_5": magnitude 7 compared with magnitude 5
  prefix: "quake:",
  random: (rand) => {
    const steps = choose(rand, [1, 2, 3]);
    const low = choose(rand, range(3, 9 - steps));
    return `${low + steps}_${low}`;
  },
  build: (param, id) => {
    const p = parseParams(param, 2);
    if (!p) return undefined;
    const [high, low] = p;
    const steps = high - low;
    if (!Number.isInteger(high) || !Number.isInteger(low) || steps < 1 || steps > 3 || low < 3 || high > 9) return undefined;
    const answer = 10 ** (1.5 * steps);
    return {
      id,
      kind: "Exponential",
      prompt: `A magnitude ${high} earthquake releases how many times more energy than a magnitude ${low}?`,
      unit: "times",
      answer: roundSig(answer, 3),
      answerText: `About ${num(roundSig(answer, 2), 0)} times`,
      explanation:
        steps === 1
          ? "Each whole step on the magnitude scale releases about 32 times more energy, even though the number only goes up by 1."
          : `Each whole step on the magnitude scale releases about 32 times more energy. ${steps} steps is ${Array(steps).fill(32).join(" × ")} ≈ ${num(roundSig(answer, 2), 0)}.`,
      source: { label: "USGS, earthquake magnitude and energy", url: "https://www.usgs.gov/programs/earthquake-hazards/earthquake-magnitude-energy-release-and-shaking-intensity" },
    };
  },
};

const PENNY_DAYS = range(15, 40);

const penny: FormulaTemplate = {
  prefix: "penny:",
  random: (rand) => String(choose(rand, PENNY_DAYS)),
  build: (param, id) => {
    const day = Number(param);
    if (!inSet(day, PENNY_DAYS)) return undefined;
    const value = (d: number) => 0.01 * 2 ** (d - 1);
    const answer = value(day);
    return {
      id,
      kind: "Exponential",
      prompt: `You have 1 cent on day 1 and double it every day. How much do you have on day ${day}, in dollars?`,
      unit: "dollars",
      answer: Math.round(answer * 100) / 100,
      answerText: about(answer, "dollars"),
      explanation: `Day ${day} is ${day - 1} doublings of a penny: 2${sup(day - 1)} cents. Most of the growth happens at the very end: on day ${day - 10} you have only about ${dollars(roundSig(value(day - 10), 2))}.`,
      source: { label: `Calculation: $0.01 × 2${sup(day - 1)}`, url: "https://en.wikipedia.org/wiki/Exponential_growth" },
    };
  },
};

const FOLDS = range(27, 52);
/** Distances to compare the stack of paper with, in km. */
const LANDMARKS: [number, string][] = [
  [8.8, "taller than Mount Everest (8.8 km)"],
  [400, "higher than the International Space Station orbits (about 400 km)"],
  [12_742, "more than the width of Earth (about 12,700 km)"],
  [384_400, "farther than the Moon (about 384,000 km)"],
  [149_600_000, "farther than the Sun (about 150 million km)"],
];

const paper: FormulaTemplate = {
  prefix: "paper:",
  random: (rand) => String(choose(rand, FOLDS)),
  build: (param, id) => {
    const folds = Number(param);
    if (!inSet(folds, FOLDS)) return undefined;
    const km = 1e-7 * 2 ** folds; // 0.1 mm = 0.0000001 km
    const landmark = [...LANDMARKS].reverse().find(([d]) => km > d);
    return {
      id,
      kind: "Exponential",
      prompt: `If you could fold a sheet of paper (0.1 mm thick) in half ${folds} times, how thick would it be, in kilometers?`,
      unit: "km",
      answer: Math.round(km),
      answerText: about(km, "km"),
      explanation: `Each fold doubles the thickness, so ${folds} folds multiply it by 2${sup(folds)}, about ${formatValue(roundSig(2 ** folds, 2), "count")}.${landmark ? ` That's ${landmark[1]}.` : ""}`,
      source: { label: `Calculation: 0.1 mm × 2${sup(folds)}`, url: "https://en.wikipedia.org/wiki/Exponential_growth" },
    };
  },
};

const TARGETS = [1e8, 5e8, 1e9, 1e10, 1e11, 1e12];
const SECONDS_PER_YEAR = 365.25 * 24 * 3600;

const perSecond: FormulaTemplate = {
  prefix: "per-second:",
  random: (rand) => String(choose(rand, TARGETS)),
  build: (param, id) => {
    const target = Number(param);
    if (!inSet(target, TARGETS)) return undefined;
    const years = target / SECONDS_PER_YEAR;
    return {
      id,
      kind: "Exponential",
      prompt: `If you earned $1 every second, nonstop, how long would it take to make ${dollars(target)}, in years?`,
      unit: "years",
      answer: Math.round(years * 10) / 10,
      answerText: years < 100 ? `About ${num(years, years < 10 ? 1 : 0)} years` : about(years, "years"),
      explanation: `A year has about 31.6 million seconds. A million seconds is under 12 days, a billion is nearly 32 years, and a trillion is about 31,700 years: each is a thousand times the last.`,
      source: { label: `Calculation: ${num(target, 0)} seconds`, url: "https://en.wikipedia.org/wiki/Orders_of_magnitude_(time)" },
    };
  },
};

export const FORMULA_TEMPLATES: FormulaTemplate[] = [iq, height, planet, invest, creditCard, startEarly, fee, inflation, quake, penny, paper, perSecond];
