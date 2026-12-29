// What a round ends with, for 8 players: the answers, then the standings, each whole on one screen with the host's button
// under it, on a small phone and a computer. The page is real, but the room is made up here (nothing reaches the server),
// so what's on screen is the same every time, and long.
import { expect, type Browser, type Page } from "@playwright/test";
import type { RoomView as BallparkRoom } from "../src/games/ballpark/protocol";
import type { RoomView as DibsRoom } from "../src/games/dibs/protocol";
import type { RoomView as HivemindRoom } from "../src/games/hivemind/protocol";
import type { RoomView as OffsideRoom } from "../src/games/offside/protocol";
import type { RoomView as SliceRoom } from "../src/games/slice/protocol";
import { newPlayer, test } from "./helpers";
import { checkLayout } from "./layout";

const NAMES = ["Samantha", "Jonathan", "Kimberly", "Maddison", "Mohammed", "Cameron", "Savannah", "Dominick"];
const ids = NAMES.map((_, i) => `p${i}`);
const players = NAMES.map((name, i) => ({
  id: ids[i]!,
  name,
  isHost: i === 0,
  connected: true,
  score: 240 - i * 25,
  color: i,
  answered: true,
  right: 1,
}));
const shared = { code: "ABCD", players, deadline: null, gameId: null, ready: null, screens: 0 };

/** A room at the end of a round, as one of its players (the host is the first). Next takes it to its standings. */
async function open(browser: Browser, game: string, room: object, you = "p0") {
  const phone = test.info().project.name === "phone";
  const page = await newPlayer(browser, { viewport: phone ? { width: 375, height: 667 } : { width: 1280, height: 800 } });
  await page.routeWebSocket(/\/ws\?/, (ws) => {
    const tell = (message: object) => ws.send(JSON.stringify(message));
    ws.onMessage((data) => {
      if (data === "ping") return ws.send("pong");
      const message = JSON.parse(String(data)) as { type: string; seq?: number };
      if (message.type === "next") tell({ type: "state", you, room: { ...room, standings: "on" } });
      tell({ type: "done", seq: message.seq, ok: true });
    });
    tell({ type: "welcome", playerId: you, token: "token" });
    tell({ type: "state", you, room });
  });
  await page.goto(`/${game}?room=ABCD`);
  return page;
}

/** The screen opened at its top, and it's all there to see: its card ends above the bar with the button. */
async function fits(page: Page, screen: string, bar: string) {
  const under = page.getByText(bar, { exact: true });
  await expect(under).toBeInViewport({ ratio: 1 });
  const at = await under.evaluate((el) => {
    const cards = [...document.querySelectorAll('section[class*="panel"]')].map((card) => card.getBoundingClientRect().bottom);
    return { scrolled: scrollY, hidden: Math.round(Math.max(...cards) - el.getBoundingClientRect().top) };
  });
  expect.soft(at.scrolled, `${screen}: opens at the top`).toBe(0);
  expect.soft(at.hidden, `${screen}: px of it out of sight`).toBeLessThanOrEqual(0);
  await checkLayout(page, screen);
}

/** The answers, then the standings with everyone on them. */
async function twoScreens(page: Page, next: string) {
  await fits(page, "Answers", "See standings");
  await page.getByRole("button", { name: "See standings" }).click();
  await expect(page.getByRole("heading", { name: "Standings" })).toBeVisible();
  for (const name of NAMES) await expect(page.getByText(name, { exact: true })).toBeVisible();
  await fits(page, "Standings", next);
}

const offside: OffsideRoom = {
  ...shared,
  phase: "reveal",
  settings: { questions: 5, seconds: 0 },
  index: 0,
  count: 5,
  question: { id: "assists-yellows-60", most: "assists", limited: "yellows", limit: 60 },
  answers: ids.map((playerId, i) => ({
    playerId,
    pick: i === 6 ? null : { id: `x${i}`, name: "Trent Alexander-Arnold", most: 120 - i * 9, limited: i === 3 ? 78 : 31 },
    points: i === 3 || i === 6 ? 0 : 100 - i * 12,
  })),
  best: { id: "best", name: "Trent Alexander-Arnold", most: 131, limited: 58 },
  standings: "next",
  revealDone: false,
};

const ballpark: BallparkRoom = {
  ...shared,
  phase: "reveal",
  settings: { rounds: 5, timer: 0 },
  round: 0,
  totalRounds: 5,
  question: { id: "made-up", prompt: "How many people live in the largest city on the longest river in South America?", unit: "count" },
  yourGuess: 1_900_000,
  yourPick: null,
  reveal: {
    answer: 2_063_689,
    answerText: "2,063,689",
    explanation:
      "Manaus grew rich on rubber in the 1890s, and built an opera house in the middle of the rainforest with tiles from Alsace.",
    kind: "Skewed",
    source: { label: "Wikipedia", url: "https://en.wikipedia.org/wiki/Manaus" },
    results: ids.map((playerId, i) => ({ playerId, guess: i === 6 ? null : 1_900_000 + i * 700_000, points: i === 6 ? 0 : 92 - i * 12 })),
  },
  daily: null,
  standings: "next",
};

const slice: SliceRoom = {
  ...shared,
  phase: "reveal",
  settings: { rounds: 5, timer: 0, lives: 3, mode: "turns", raceTimer: 90 },
  round: 0,
  totalRounds: 5,
  categoryCount: 100,
  category: {
    id: "made-up",
    title: "Most-visited national parks in the United States",
    measure: "visits",
    people: false,
    answers: ["Great Smoky Mountains", "Zion", "Grand Canyon", "Yellowstone", "Rocky Mountain", "Yosemite", "Acadia", "Grand Teton"].map(
      (label, i) => ({ id: `a${i}`, label, valueText: `${13 - i}.2 million`, points: 24 - i * 3, foundBy: i < 6 ? ids[i] : undefined }),
    ),
    remaining: 0,
    source: { label: "National Park Service", url: "https://www.nps.gov" },
  },
  order: ids,
  turn: null,
  startsAt: null,
  lives: Object.fromEntries(ids.map((id) => [id, 0])),
  wrongIds: [],
  roundPoints: Object.fromEntries(ids.slice(0, 6).map((id, i) => [id, 24 - i * 3])),
  log: [],
  skipped: null,
  canSkip: true,
  daily: null,
  standings: "next",
};

test("Offside: a round's picks, then its standings", async ({ browser }) => {
  await twoScreens(await open(browser, "offside", offside), "Next round");
});

test("Ballpark: a question's answer, then its standings", async ({ browser }) => {
  await twoScreens(await open(browser, "ballpark", ballpark), "Next question");
});

test("Slice: a category's answers, then its standings", async ({ browser }) => {
  const page = await open(browser, "slice", slice);
  await expect(page.getByRole("img", { name: "Pie chart of the answers" })).toBeVisible();
  await twoScreens(page, "Next category");
  // The longest there are leave a small phone no room for the pie, but they're all there.
  const films = ["Dead Man's Chest", "On Stranger Tides", "At World's End", "Dead Men Tell No Tales", "The Curse of the Black Pearl"];
  const labels = [
    ...films.map((film) => `Pirates of the Caribbean: ${film}`),
    "Alice in Wonderland",
    "Fantastic Beasts: The Crimes of Grindelwald",
    "Charlie and the Chocolate Factory",
  ];
  const answers = slice.category!.answers.map((a, i) => ({ ...a, label: labels[i]!, valueText: "$795 million", foundBy: ids[i] }));
  const title = "Johnny Depp's highest-grossing films";
  await fits(await open(browser, "slice", { ...slice, category: { ...slice.category, title, answers } }), "Long answers", "See standings");
});

test("Hivemind: matching answers, for the host and everyone else", async ({ browser }) => {
  const said = ["Peanut butter", "Peanut butter", "Strawberries", "Jam", "Grape jelly", "Chocolate spread", "Honey", "Bananas"];
  const hivemind: HivemindRoom = {
    ...shared,
    phase: "reveal",
    settings: { mode: "match", rounds: 5, seconds: 60 },
    index: 0,
    count: 5,
    category: "Something you'd put in a sandwich with peanut butter",
    mine: null,
    bets: [],
    answers: ids.map((playerId, i) => {
      const home = ids[said.indexOf(said[i]!)]!;
      const times = i < 2 ? 2 : 0;
      return { playerId, name: NAMES[i]!, color: i, text: said[i]!, bet: (i % 5) + 1, home, group: home, ruling: null, times };
    }),
    missed: [],
  };
  await fits(await open(browser, "hivemind", hivemind), "The host's tiles", "Done");
  await fits(await open(browser, "hivemind", hivemind, "p1"), "Everyone else's", "Samantha is matching answers");
});

test("Dibs: the final standings", async ({ browser }) => {
  const letters = "CODEISBRBDERLEORYEUOUATFS";
  const dibs: DibsRoom = {
    ...shared,
    phase: "over",
    settings: { mode: "share", size: 5, seconds: 60 },
    grid: { letters, size: 5, theme: "food", themeWords: ["beef"], words: ["beef", "blueberry"], hidden: "blueberry" },
    claims: [{ word: "blueberry", by: "p0", also: ids.slice(1), points: 20, theme: true, hidden: true }],
    startsAt: null,
    hiddenBy: "p0",
    missed: ["edible", "berry", "beer", "feta", "rye"].map((word) => ({ word, points: 8, theme: true })),
    revealSkipped: true,
    revealFast: false,
    revealDone: false,
    ready: { min: 2, ready: ids.slice(1, 4), waiting: [ids[0]!, ...ids.slice(4)], startsAt: null },
  };
  const page = await open(browser, "dibs", dibs);
  await expect(page.getByRole("heading", { name: "You 🏆" })).toBeVisible();
  // Everyone, and the button to play again, are in sight. A computer has room for the grid and the words too.
  const phone = test.info().project.name === "phone";
  await expect(page.getByRole("listitem").filter({ hasText: "Dominick" })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "Play again" })).toBeInViewport({ ratio: 1 });
  if (!phone) await expect(page.getByRole("button", { name: "All words →" })).toBeInViewport({ ratio: 1 });
  await checkLayout(page, "Final standings");
});
