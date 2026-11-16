// Questions whose numbers are picked at random and whose answer is worked out with a formula: bell-curve
// percentages (IQ, height) and the scale of the solar system. Each comes up about as often as any one
// fixed question.
// Shared by the browser and the room server: keep it free of browser-only code.
import { formatValue } from "./scoring";
import { choose, normalCdf, num, roundPercent, roundSig, type Template } from "./template";

type FormulaTemplate = Omit<Template, "share">;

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
    const sdText = Number.isInteger(sds)
      ? `${sds} standard deviation${sds === 1 ? "" : "s"}`
      : `about ${sds.toFixed(1)} standard deviations`;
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

export const FORMULA_TEMPLATES: FormulaTemplate[] = [iq, height, planet];
