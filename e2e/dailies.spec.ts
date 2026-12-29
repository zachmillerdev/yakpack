// Every game's Daily, played well: right answers all the way to the results, whose total has to be the sum of its rounds
// on the page and in the share text. On a normal run the days are random. `npm run dailies` plays the live site's
// for tomorrow (UPCOMING, in serve.mjs), and keeps what the nightly run looks at in .wrangler/dailies/<game>-<width>/: a
// screenshot of each screen, all of them on a few sheets, and notes.md with the questions, their answers and sources.
import { expect, type Page, type Response } from "@playwright/test";
import { runnerImport } from "vite";
import animalsFile from "../src/games/wildcard/data/animals.json" with { type: "json" };
import womenFile from "../src/games/her-name/data/women.json" with { type: "json" };
import { resolveQuestion } from "../src/games/ballpark/generated";
import { PICKERS } from "../src/games/ballpark/pickers";
import { scoreGuess } from "../src/games/ballpark/scoring";
import type { PublicGrid } from "../src/games/dibs/protocol";
import { getCategory as herNameCategory } from "../src/games/her-name/categories";
import { TIERS } from "../src/games/her-name/settings";
import { parseWomen, type WomenFile } from "../src/games/her-name/women";
import { getCategory as sliceCategory } from "../src/games/slice/categories";
import { optionName } from "../src/games/slice/lists";
import type { RoomView as SliceRoom } from "../src/games/slice/protocol";
import { parseAnimals, type AnimalsFile } from "../src/games/wildcard/animals";
import { getCategory as wildcardCategory } from "../src/games/wildcard/categories";
import type { DailyResults } from "../src/lib/apiTypes";
import { startDaily, test } from "./helpers";
import { addNotes, emptyFolder } from "./keep.mjs";

test.describe.configure({ timeout: 120_000 });

/** One game's Daily being played: its page, and the notes and screenshots kept from it. */
class Play {
  private shots: Buffer[] = [];
  private crashes: string[] = [];
  private folder: string | null;

  constructor(
    readonly page: Page,
    readonly game: string,
  ) {
    this.folder = process.env.UPCOMING ? emptyFolder(`${game}-${test.info().project.name}`) : null;
    page.on("pageerror", (e) => this.crashes.push(e.message));
  }

  note(...lines: string[]) {
    if (this.folder) addNotes(this.folder, lines);
  }

  /** Looks at the screen: it doesn't scroll sideways. Keeps a picture. */
  async look(name: string) {
    if (this.folder) {
      const path = `${this.folder}/${String(this.shots.length + 1).padStart(2, "0")}-${name}.png`;
      this.shots.push(await this.page.screenshot({ path, fullPage: true, scale: "css" }));
    }
    const over = await this.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect.soft(over, `${name} scrolls sideways`).toBeLessThanOrEqual(0);
  }

  /** Every screen on a few big pictures, in order, so they're quick to look through: sheet-1.png and on. */
  private async sheets() {
    const phone = this.page.viewportSize()!.width < 600;
    const [across, each] = phone ? [5, 10] : [2, 6];
    const page = await this.page.context().newPage();
    await page.setViewportSize({ width: 1500, height: 800 });
    for (let from = 0; from < this.shots.length; from += each) {
      const images = this.shots.slice(from, from + each).map((shot) => `<img src="data:image/png;base64,${shot.toString("base64")}">`);
      await page.setContent(`<style>
        body { margin: 0; display: grid; grid-template-columns: repeat(${across}, 1fr); gap: 8px; background: #888; align-items: start }
        img { width: 100%; max-height: ${phone ? 750 : 800}px; object-fit: contain; object-position: top }
      </style>${images.join("")}`);
      await page.screenshot({ path: `${this.folder}/sheet-${from / each + 1}.png`, fullPage: true, scale: "css" });
    }
    await page.close();
  }

  /** What today's Daily has, by id. Ask once it's been opened: a day with none yet is picked then. */
  async items(): Promise<string[]> {
    const day = new URL(this.page.url()).pathname.split("/").at(-1);
    const { dailies } = (await (await this.page.request.get(`/api/upcoming?day=${day}`)).json()) as {
      dailies: { game: string; itemIds: string[] }[];
    };
    return dailies.find((d) => d.game === this.game)!.itemIds;
  }

  /** At the results: the total is `expected`, and the same on the page, round by round, and in the share text. */
  async finish(expected: number) {
    const { page, game } = this;
    // Shares go here instead of the clipboard or a phone's share sheet.
    await page.evaluate(() => {
      Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: async (text: string) => void document.documentElement.setAttribute("data-shared", text) },
        configurable: true,
      });
    });
    await expect(page.getByText(/First to play|Top \d+%/).first()).toBeVisible();
    await this.look("results");
    const results = (await (await page.request.get(`/api${new URL(page.url()).pathname}/results`)).json()) as DailyResults;
    if (results.status !== "finished") throw new Error(`${game} wasn't saved`);
    expect(results.total).toBe(expected);
    expect(results.items.reduce((sum, item) => sum + item.score, 0)).toBe(expected);
    await expect(page.getByText(expected.toLocaleString("en-US"), { exact: true }).first()).toBeVisible();
    await page.getByRole("button", { name: "Share", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-shared", /\S/);
    const shared = (await page.locator("html").getAttribute("data-shared"))!;
    // Offside shares its picks, not a total.
    if (game !== "offside") expect(shared).toMatch(new RegExp(`\\b${expected}\\b`));
    if (this.folder) await this.sheets();
    this.note("## Results", `Total: ${expected}`, "Share text:", "```", shared, "```");
    expect(this.crashes).toEqual([]);
  }
}

/** What the server answers when a Daily that runs in the browser starts. */
const started = (page: Page, game: string): Promise<Response> =>
  page.waitForResponse((r) => new RegExp(`/api/${game}/daily/[\\d-]+/start$`).test(r.url()));

test("Slice: every answer of the Daily pie", async ({ page }) => {
  const play = new Play(page, "slice");
  let room: SliceRoom | undefined;
  page.on("websocket", (ws) =>
    ws.on("framereceived", ({ payload }) => {
      const message = String(payload).startsWith("{") ? JSON.parse(String(payload)) : null;
      if (message?.type === "state") room = message.room;
    }),
  );
  await startDaily(page, "slice");
  for (const [round, id] of (await play.items()).entries()) {
    const category = sliceCategory(id)!;
    play.note(
      `## ${category.title} (${id})`,
      [category.measure, category.note].filter(Boolean).join(". "),
      ...category.answers.map((a) => `- ${a.label}: ${a.valueText && `${a.valueText}, `}${a.points} points`),
      `Source: ${category.source.url}`,
    );
    await expect(page.getByLabel(`Category ${round + 1} of 5`)).toBeVisible();
    const box = page.getByRole("combobox").or(page.getByLabel("Your answer"));
    for (const [n, answer] of category.answers.entries()) {
      await expect(box).toBeVisible();
      if (n < 2) await play.look(`round-${round + 1}-${n ? "one-found" : "start"}`);
      // A tie's label can be longer than the 60 letters the box takes: one of its names, then.
      const typed = answer.label.length > 60 ? answer.label.split(" / ")[0] : answer.label;
      await box.fill(category.list ? optionName(category.list, answer.id)! : typed);
      await box.press("Enter");
      const found = () => room?.category?.answers.filter((a) => a.foundBy).length;
      await expect.poll(found, { message: `"${answer.label}" counts in ${id}` }).toBe(n + 1);
      // The newest answer goes on top, where a phone's keyboard doesn't cover it.
      if (n === 1) {
        const rows = page.getByRole("list", { name: "Answers found" }).getByRole("listitem");
        await expect(rows.first()).toContainText(answer.label);
      }
    }
    const next = page.getByRole("button", { name: round < 4 ? "Next category" : "See your results" }).first();
    await expect(next).toBeVisible();
    await play.look(`round-${round + 1}-over`);
    await next.click();
  }
  await play.finish(500);
});

test("Ballpark: every answer of the Daily lineup", async ({ page }) => {
  const play = new Play(page, "ballpark");
  await startDaily(page, "ballpark");
  let total = 0;
  for (const [round, id] of (await play.items()).entries()) {
    const q = resolveQuestion(id)!;
    play.note(`## ${q.prompt} (${id})`, `Answer: ${q.answerText}`, q.explanation, `Source: ${q.source.url}`);
    await expect(page.getByText(`Question ${round + 1} of 5`)).toBeVisible();
    await expect(page.getByText(q.prompt)).toBeVisible();
    await play.look(`question-${round + 1}`);
    if (q.pick) {
      const { options, value } = PICKERS[q.pick];
      const off = (option: { id: string }) => Math.abs(value(option.id, q.answer)! - q.answer);
      const best = options.reduce((a, b) => (off(b) < off(a) ? b : a));
      total += scoreGuess(value(best.id, q.answer)!, q.answer, q.unit, q.spread);
      await page.getByRole("combobox").fill(best.name);
      // On a phone, the open list covers the button.
      await page.getByRole("combobox").press("Escape");
    } else {
      total += 100;
      await page.getByLabel("Your guess").fill(String(q.answer));
    }
    await page.getByRole("button", { name: "Lock it in" }).click();
    const next = page.getByRole("button", { name: round < 4 ? "Next question" : "See your results" }).first();
    await expect(next).toBeVisible();
    await play.look(`answer-${round + 1}`);
    await next.click();
  }
  await play.finish(total);
});

test("Dibs: the Daily grid's best word, and some others", async ({ page }) => {
  const play = new Play(page, "dibs");
  // Its 2 minutes run in the browser, so the test moves its clock on.
  await page.clock.install();
  const start = started(page, "dibs");
  await startDaily(page, "dibs");
  const { grid } = (await (await start).json()) as { grid: PublicGrid };
  const theme = new Set(grid.themeWords);
  play.note(
    `## Theme: ${grid.theme}`,
    `Best word: ${grid.hidden}`,
    `Theme words: ${grid.words.filter((w) => theme.has(w)).join(", ")}`,
    `Longest others: ${grid.words
      .filter((w) => !theme.has(w))
      .sort((a, b) => b.length - a.length)
      .slice(0, 30)
      .join(", ")}`,
  );
  await expect(page.getByRole("grid")).toBeVisible();
  await play.look("start");
  const others = grid.words.filter((w) => w !== grid.hidden);
  const words = [...others.filter((w) => theme.has(w)).slice(0, 4), ...others.filter((w) => !theme.has(w)).slice(0, 4), grid.hidden];
  let total = 0;
  for (const word of words) {
    await page.keyboard.type(word);
    await page.keyboard.press("Enter");
    const status = page.getByRole("status");
    await expect(status).toContainText(word === grid.hidden ? "The best word!" : word.toUpperCase());
    total += Number(/\+(\d+)/.exec(await status.innerText())![1]);
  }
  await play.look("words-found");
  await page.clock.runFor(125_000);
  await expect(page.getByText("Your words")).toBeVisible();
  await play.finish(total);
});

test("Wildcard: an answer for each round of the Daily hand", async ({ page }) => {
  const play = new Play(page, "wildcard");
  const animals = parseAnimals(animalsFile as unknown as AnimalsFile);
  const start = started(page, "wildcard");
  await startDaily(page, "wildcard");
  const { categories } = (await (await start).json()) as { categories: string[] };
  let total = 0;
  for (const [round, id] of categories.entries()) {
    const best = animals.topIn(id, 25);
    play.note(`## ${wildcardCategory(id)!.title} (${id})`, `Best known: ${best.map((a) => a.name).join(", ")}`);
    // (The first is dealt once the animal list, 11 MB, is in and read.)
    await expect(page.getByText(`Round ${round + 1} of 5`)).toBeVisible({ timeout: 30_000 });
    await play.look(`round-${round + 1}`);
    // The longest name of those, to see that it fits its card.
    const [answer] = best.filter((a) => animals.judge(a.name, id).result === "counted").sort((a, b) => b.name.length - a.name.length);
    const judged = animals.judge(answer.name, id);
    if (judged.result !== "counted") throw new Error(id);
    total += judged.points;
    await page.getByRole("textbox", { name: /^An animal/ }).fill(answer.name);
    await page.getByRole("button", { name: "Lock in" }).click();
    const next = page.getByRole("button", { name: round < 4 ? "Next round" : "See your results" });
    await expect(next).toBeVisible();
    // (A 100-point card's points fly into the total: they're in the page's text too, between the two.)
    await expect(page.getByText(new RegExp(`${total}(\\+100)? points so far`))).toBeVisible();
    await play.look(`answer-${round + 1}`);
    await next.click();
  }
  await play.finish(total);
});

test("Her name: ten women in each round of the Daily roll call", async ({ page }) => {
  const play = new Play(page, "her-name");
  const women = parseWomen(womenFile as unknown as WomenFile);
  const start = started(page, "her-name");
  await startDaily(page, "her-name");
  const { categories } = (await (await start).json()) as { categories: string[] };
  let total = 0;
  for (const [round, id] of categories.entries()) {
    const known = women.categories.get(id)!.map((rank) => women.all[rank]);
    play.note(
      `## ${herNameCategory(id)!.title} (${id}, ${known.length} women)`,
      `Best known: ${known
        .slice(0, 40)
        .map((w) => w.name)
        .join(", ")}`,
    );
    if (round) await page.getByRole("button", { name: `Start round ${round + 1}` }).click();
    // (The first starts once the list of women, 6 MB, is in and read.)
    await expect(page.getByText(`Round ${round + 1} of 3`)).toBeVisible({ timeout: 30_000 });
    await play.look(`round-${round + 1}`);
    // Where two share a name, typing it means the better known one.
    const named = known.filter((w) => women.find(w.name)?.id === w.id).slice(0, 10);
    for (const w of named) {
      const box = page.getByRole("textbox", { name: /^Name a woman/ });
      await box.fill(w.name);
      await box.press("Enter");
      await expect(page.getByRole("listitem").filter({ hasText: w.name }).first()).toBeVisible();
      total += TIERS[w.tier].points;
    }
    await play.look(`round-${round + 1}-named`);
    await page.getByRole("button", { name: "Give up" }).click();
    await expect(page.getByText("Round over")).toBeVisible();
    await play.look(`round-${round + 1}-over`);
  }
  await page.getByRole("button", { name: "See your results" }).click();
  await play.finish(total);
});

test("Offside: the Daily's best team", async ({ page }) => {
  const play = new Play(page, "offside");
  // Loaded as the site's build does: the test runner can't read its data files.
  const { getDailyQuestion, getPlayer, questionTitle, roundOptions, ruleText, statOf } = (
    await runnerImport<typeof import("../src/games/offside/data")>("./src/games/offside/data.ts")
  ).module;
  await page.goto("/offside");
  await page.getByRole("link", { name: "Play" }).click();
  await expect(page.getByRole("combobox")).toBeVisible();
  const q = getDailyQuestion((await play.items())[0])!;
  play.note(
    `## ${questionTitle(q)}, ${ruleText(q)} (${q.id})`,
    `Best team, ${q.bestScore}: ${q.best.map((id) => `${getPlayer(id)!.name} ${statOf(getPlayer(id)!, q)}`).join(", ")}`,
  );
  await play.look("start");
  const names = new Map(roundOptions(q).map((o) => [o.id, o.name]));
  for (const [n, id] of q.best.entries()) {
    const box = page.getByRole("combobox");
    await box.fill(names.get(id)!);
    await box.press("Enter");
    if (n < 4) await expect(page.getByLabel(new RegExp(`^Your ${["2nd", "3rd", "4th", "5th"][n]} player`))).toBeVisible();
    if (n === 2) await play.look("three-picked");
  }
  await expect(page.getByText("Your team")).toBeVisible();
  await play.finish(q.bestScore);
});
