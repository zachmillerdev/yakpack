// Made-up players for every daily, so the first person to play has someone to compare with. They aren't accounts and
// never open the site: each evening's scheduled run works out what about 100 players of different skill would score on
// tomorrow's items, by each game's own rules, and adds their scores to daily_bot_counts. Everything that counts a day's
// players counts them the same as real ones, and nothing on the site mentions them.
//
// They score about a third less than real players did up to December 2026, who were mostly keen ones: a newcomer should
// beat a fair few of them (bots.test.ts has the ranges).
import { resolveQuestion } from "../src/games/ballpark/generated";
import type { Question } from "../src/games/ballpark/questions";
import { scoreGuess } from "../src/games/ballpark/scoring";
import { MIN_WORD } from "../src/games/dibs/settings";
import { TIERS as HER_NAME_TIERS } from "../src/games/her-name/settings";
import { getDailyQuestion, knows, offsidePicks, pickOffside, PLAYERS, statOf, teamResult, type Player } from "../src/games/offside/data";
import { TEAM_SIZE } from "../src/games/offside/settings";
import { getCategory } from "../src/games/slice/categories";
import { DAILY_LIVES } from "../src/games/slice/dailySettings";
import { TIERS } from "../src/games/wildcard/settings";
import { addDays, dailyDay, type ScoreCounts } from "../src/lib/daily/daily";
import { gridById, publicGrid, wordPoints } from "./dibs-data";
import type { Env } from "./env";
import { NAMED_HER_SLOT } from "./her-name-featured";

type Random = () => number;
/** What one bot scores on each of a day's items. `skill` is 0 (a beginner) to 1 (an expert). */
type Play = (skill: number) => number[];

/** Bots a day: a different number each day. */
export const FEWEST_BOTS = 80;
export const MOST_BOTS = 120;

/** Random numbers that are always the same for a seed (mulberry32), so a day's bots can be worked out again. */
function seeded(seed: string): Random {
  let a = 2166136261;
  for (const c of seed) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random number from a bell curve around 0 (standard deviation 1). */
const normal = (random: Random) => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());

/** An index from `weights`, as likely as its weight. */
function weighted(weights: number[], random: Random): number {
  let left = random() * weights.reduce((sum, w) => sum + w, 0);
  const i = weights.findIndex((w) => (left -= w) < 0);
  return i < 0 ? weights.length - 1 : i;
}

// ── How each game's bots play. Each gets a day's items, or gives null if it can't play them (a retired one). ────────

/** Slice categories most people can finish. In any other, a bot hardly ever gets all 100. */
export const EASY_TO_FINISH = new Set([
  "planets",
  "great-lakes",
  "nyc-boroughs",
  "new-england-states",
  "pacific-states",
  "n-states",
  "gulf-coast-states",
  "seven-dwarfs",
  "friends-main-cast",
  "mystery-inc",
  "incredibles-family",
  "inside-out-emotions",
  "spice-girls",
  "one-direction",
  "harry-potter-films",
  "mm-colors",
  "car-colors",
  "chess-pieces",
  "basic-tastes",
  "facebook-reactions",
]);

/** Slice: name answers until they're out of hearts, the biggest slices first more often than not. */
function slice(ids: string[], random: Random): Play | null {
  const pies = ids.map((id) => ({
    answers: getCategory(id)?.answers.map((a) => a.points),
    hard: normal(random) * 0.1,
    // How much harder the last answer is, and the one before it.
    last: EASY_TO_FINISH.has(id) ? [1, 1] : [0.12, 0.6],
  }));
  if (pies.some((p) => !p.answers)) return null;
  return (skill) =>
    pies.map(({ answers, hard, last }) => {
      const left = [...answers!];
      let score = 0;
      for (let hearts = DAILY_LIVES; hearts > 0 && left.length;)
        // The answers left get harder to think of.
        if (random() < (0.42 + 0.36 * skill - hard - 0.03 * (answers!.length - left.length)) * (last[left.length - 1] ?? 1)) {
          score += left.splice(weighted(left, random), 1)[0];
        } else hearts--;
      return score;
    });
}

/** The guess that's `d` away from the answer, on the scale Ballpark scores by (signedDistance in scoring.ts). */
function guessAway(q: Question, d: number): number {
  if (q.unit === "ordinal") return Math.max(1, Math.round(q.answer + (d * 3) / Math.LN2));
  if (q.unit === "year") {
    const now = new Date().getUTCFullYear();
    return Math.min(now, Math.round(now - Math.max(now - q.answer, 0.5) * Math.exp((-d * Math.log(1.2)) / Math.LN2)));
  }
  const off = q.spread && q.spread > 1 ? (d * Math.log(q.spread)) / Math.LN2 : d;
  if (q.unit === "percent") {
    const p = Math.min(Math.max(q.answer, 0.05), 99.95) / 100;
    return 100 / (1 + Math.exp(-(Math.log(p / (1 - p)) + off)));
  }
  return q.answer * Math.exp(off);
}

/** Ballpark: guesses further off the weaker the bot, on a question that's easier or harder and that most people guess high or low on. */
function ballpark(ids: string[], random: Random): Play | null {
  const questions = ids.map((id) => ({ q: resolveQuestion(id), spread: 0.45 + 0.9 * random(), lean: normal(random) * 0.3 }));
  if (questions.some(({ q }) => !q)) return null;
  return (skill) =>
    questions.map(({ q, spread, lean }) =>
      random() < 0.03
        ? 0
        : scoreGuess(guessAway(q!, (lean + normal(random) * spread) * (1.5 - 0.8 * skill)), q!.answer, q!.unit, q!.spread),
    );
}

/** Dibs: more words, and longer ones, the better the bot. Theme words are looked for, and known by everyone. */
function dibs(ids: string[], random: Random): Play | null {
  const record = gridById(ids[0]);
  if (!record) return null;
  const grid = publicGrid(record);
  const theme = new Set(grid.themeWords);
  const words = grid.words
    .filter((w) => w !== grid.hidden)
    .map((w) => ({ points: wordPoints(grid, w), ease: (theme.has(w) ? 5 : 1) * 0.55 ** (w.length - MIN_WORD) }));
  return (skill) => {
    const score = random() < 0.05 + 0.3 * skill ? wordPoints(grid, grid.hidden) : 0;
    const finds = Math.round((19 + 45 * skill) * Math.exp(normal(random) * 0.15));
    // When they'd spot each word, sooner the easier it is: the first ones are what they find. The same odds as drawing
    // them one by one by ease, but in one pass: Cloudflare stops a nightly run that takes too much processing time.
    const spotted = words.map(({ points, ease }) => ({ points, at: -Math.log(1 - random()) / ease })).sort((x, y) => x.at - y.at);
    return [spotted.slice(0, finds).reduce((sum, w) => sum + w.points, score)];
  };
}

/** Offside: the best five they can think of, further down the list and more often over the limit the weaker the bot. */
function offside(ids: string[], random: Random): Play | null {
  const q = getDailyQuestion(ids[0]);
  if (!q) return null;
  const byStat = PLAYERS.filter((p) => knows(p, q)).sort((a, b) => statOf(b, q) - statOf(a, q));
  const onside = byStat.filter((p) => !pickOffside(p, q));
  return (skill) => {
    const team: Player[] = [];
    for (let tries = 0; team.length < TEAM_SIZE && tries < 200; tries++) {
      const from = random() < 0.25 - 0.2 * skill ? byStat : onside;
      const reach = 6 + 90 * (1 - skill) ** 2;
      const pick = from[Math.min(from.length - 1, Math.floor(-Math.log(1 - random()) * reach))];
      if (team.includes(pick)) continue;
      // A good player keeps track of how much of the limit is left.
      if (random() < 0.4 + 0.6 * skill && from === onside && offsidePicks([...team, pick], q)[team.length]) continue;
      team.push(pick);
    }
    return [teamResult(team, q).score];
  };
}

/** Wildcard and Her name: one answer a round, a rarer one the better the bot (tier `usual` for a beginner), or none at all. */
const oneAnswer =
  (tiers: readonly { points: number }[], usual: number) =>
  (ids: string[], random: Random): Play => {
    const hard = ids.map(() => random());
    return (skill) =>
      hard.map((h) => {
        if (random() < (0.05 + 0.2 * h) * (1.5 - skill)) return 0;
        const rarity = usual + 1.4 * skill;
        return tiers[Math.min(tiers.length - 1, Math.max(0, Math.round(rarity + normal(random))))].points;
      });
  };

const GAMES: Record<string, (ids: string[], random: Random) => Play | null> = {
  slice,
  ballpark,
  dibs,
  offside,
  wildcard: oneAnswer(TIERS, 1.3),
  // Lower: the first woman real players thought of was worth 14 on average, their best in two minutes 29.
  "her-name": oneAnswer(HER_NAME_TIERS, 0.65),
};

/** Every bot's scores on a day's items, or null if the game's bots can't play them. */
export function botPlays(game: string, day: string, itemIds: string[]): number[][] | null {
  const random = seeded(`${game}:${day}`);
  const play = GAMES[game]?.(itemIds, random);
  if (!play) return null;
  const bots = FEWEST_BOTS + Math.floor(random() * (MOST_BOTS - FEWEST_BOTS + 1));
  // Most are beginners, with a few good ones and no experts: two random numbers multiplied, then cut (0.18 on average).
  return Array.from({ length: bots }, () => play(0.7 * random() * random()));
}

/** How many got each score: [slot, score, players], as in daily_counts (slot -1 is the total). */
export function countPlays(plays: number[][]): [slot: number, score: number, n: number][] {
  const counts = new Map<string, number>();
  const add = (slot: number, score: number) => counts.set(`${slot} ${score}`, (counts.get(`${slot} ${score}`) ?? 0) + 1);
  for (const scores of plays) {
    add(
      -1,
      scores.reduce((sum, s) => sum + s, 0),
    );
    scores.forEach((s, i) => add(i, s));
  }
  return [...counts].map(([key, n]) => [...(key.split(" ").map(Number) as [number, number]), n]);
}

/** How many of a day's `bots` named Her name's Woman of the day: about 1 in 30 (you name one woman a round, and she's in one of the five), more on some days than others. */
export function namedHer(day: string, bots: number): number {
  const random = seeded(`her:${day}`);
  const known = random() * 0.07;
  return Array.from({ length: bots }, random).filter((r) => r < known).length;
}

/** How many made-up lists Name them all has. */
export const LIST_BOTS = 412;

/**
 * How long the made-up players' Name them all lists are, as [names, players]: most try a handful and leave, half stop
 * by about 9, and a few go on for hundreds. Always the same lists, so your rank only moves when someone names more.
 */
export function botLists(): ScoreCounts {
  const random = seeded("her-name:lists");
  const counts = new Map<number, number>();
  for (let i = 0; i < LIST_BOTS; i++) {
    const names = Math.min(600, Math.max(1, Math.round(9 * Math.exp(1.3 * normal(random)))));
    counts.set(names, (counts.get(names) ?? 0) + 1);
  }
  return [...counts];
}

/**
 * Bots for every picked day that has none, past ones too, up to the day after tomorrow: not the whole picked week, since
 * its items can still be changed by hand. One statement a day, so a day has all its bots or none.
 */
export async function addBots(env: Env): Promise<void> {
  const { results } = await env.DB.prepare(
    `SELECT game, day, item_ids FROM daily d
      WHERE day <= ? AND NOT EXISTS (SELECT 1 FROM daily_bot_counts b WHERE b.game = d.game AND b.day = d.day)
      ORDER BY day DESC`,
  )
    .bind(addDays(dailyDay(), 2))
    .all<{ game: string; day: string; item_ids: string }>();
  for (const { game, day, item_ids } of results) {
    try {
      const plays = botPlays(game, day, JSON.parse(item_ids) as string[]);
      if (!plays) continue;
      const counts = countPlays(plays);
      const named = game === "her-name" ? namedHer(day, plays.length) : 0;
      if (named) counts.push([NAMED_HER_SLOT, 1, named]);
      await env.DB.prepare(
        `INSERT OR IGNORE INTO daily_bot_counts (game, day, slot, score, n)
         SELECT ?, ?, value ->> 0, value ->> 1, value ->> 2 FROM json_each(?)`,
      )
        .bind(game, day, JSON.stringify(counts))
        .run();
    } catch (err) {
      console.error("Bots", game, day, err);
    }
  }
}
