// The daily pages shared by Slice and Ballpark (DailyPage.tsx, api.ts): playing a day, its results, sharing them,
// and the list of every day so far.
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderApp, location } from "../../test/render";
import { api } from "../../test/api";
import { FakeWebSocket } from "../../test/socket";
import { addDays, dailyDay } from "./daily";
import type { DailyLeftover, DailyResults } from "../apiTypes";

const today = dailyDay();
const past = addDays(today, -3);

function finished(day: string, n: number): DailyResults {
  return {
    status: "finished",
    day,
    number: 9,
    total: 640,
    counts: [
      [640, 1],
      [300, 2],
      [900, 1],
    ],
    items: Array.from({ length: n }, (_, i) => ({
      id: `item-${i}`,
      title: `Item ${i + 1}`,
      score: i === 0 ? 100 : 40,
      counts: [
        [i === 0 ? 100 : 40, 1],
        [60, 3],
      ],
    })),
    gameId: "g_9",
  };
}

describe.each([
  ["ballpark", "Daily lineup #9", 10, "Past lineups", "question"],
  ["slice", "Daily pie #9", 5, "Old pies", "category"],
] as const)("%s's Daily", (game, name, items, pastLabel, itemWord) => {
  it("shows your results: score, Top %, and each item", async () => {
    api({ [`GET /api/${game}/daily/${past}/results`]: finished(past, items) });
    const { user } = renderApp(`/${game}/daily/${past}`);
    expect(await screen.findByText(new RegExp(`^${name} · `))).toBeInTheDocument();
    expect(screen.getByText("640")).toBeInTheDocument();
    expect(screen.getByText("Top 33% of 4 players.")).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`^${itemWord} by ${itemWord}$`, "i"))).toBeInTheDocument();
    const rows = screen.getAllByRole("button", { expanded: false });
    expect(rows).toHaveLength(items);
    await user.click(rows[0]);
    expect(screen.getByText(`You scored 100 of 100: Top 1% on this ${itemWord}.`)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See answers" })).toHaveAttribute("href", `/${game}/results/g_9`);
    expect(screen.getByRole("link", { name: `${pastLabel} →` })).toHaveAttribute(
      "href",
      `/${game}/${game === "slice" ? "old-pies" : "past-lineups"}`,
    );
    // See answers, then back to these results, named after the Daily.
    api({ "GET /api/games/g_9": new Response("", { status: 404 }) });
    await user.click(screen.getByRole("link", { name: "See answers" }));
    expect(await screen.findByRole("link", { name: `← ${name}` })).toHaveAttribute("href", `/${game}/daily/${past}`);
  });

  it("goes back to Yak Pack's home page when opened from there, through See answers and back too", async () => {
    api({
      [`GET /api/${game}/daily/${today}/results`]: finished(today, items),
      "GET /api/daily": { day: today, games: [{ game, number: 9, status: "finished" }], streak: 1 },
      "GET /api/games/g_9": new Response("", { status: 404 }),
    });
    const { user } = renderApp("/");
    await user.click(await screen.findByRole("link", { name: `${game === "slice" ? "Slice" : "Ballpark"}: Done` }));
    expect(await screen.findByRole("link", { name: "← Yak Pack" })).toHaveAttribute("href", "/");
    await user.click(screen.getByRole("link", { name: "See answers" }));
    await user.click(await screen.findByRole("link", { name: `← ${name}` }));
    await user.click(await screen.findByRole("link", { name: "← Yak Pack" }));
    expect(location.current).toBe("/");
  });

  it("goes back to the past list, at the same filter, when opened from there, through See answers and back too", async () => {
    const pastPath = `/${game}/${game === "slice" ? "old-pies" : "past-lineups"}`;
    api({
      [`GET /api/${game}/daily/leftovers`]: [
        { day: today, number: 10, play: null },
        { day: past, number: 9, play: { total: 640, finished: true, top: 33 } },
      ],
      [`GET /api/${game}/daily/${past}/results`]: finished(past, items),
      "GET /api/games/g_9": new Response("", { status: 404 }),
    });
    const { user } = renderApp(pastPath);
    await screen.findByRole("list");
    await user.click(screen.getByRole("button", { name: "Played" }));
    expect(location.current).toBe(`${pastPath}?show=played`);
    await user.click(within(screen.getByRole("list")).getByRole("link", { name: "Results" }));
    expect(await screen.findByRole("link", { name: `← ${pastLabel}` })).toHaveAttribute("href", `${pastPath}?show=played`);
    await user.click(screen.getByRole("link", { name: "See answers" }));
    await user.click(await screen.findByRole("link", { name: `← ${name}` }));
    await user.click(await screen.findByRole("link", { name: `← ${pastLabel}` }));
    expect(location.current).toBe(`${pastPath}?show=played`);
    expect(await screen.findByRole("button", { name: "Played" })).toHaveAttribute("aria-pressed", "true");
    expect(within(screen.getByRole("list")).getAllByRole("listitem")).toHaveLength(1);
  });

  it("goes back to the game's page otherwise", async () => {
    api({ [`GET /api/${game}/daily/${past}/results`]: finished(past, items) });
    renderApp(`/${game}/daily/${past}`);
    expect(await screen.findByRole("link", { name: `← ${game === "slice" ? "Slice" : "Ballpark"}` })).toHaveAttribute("href", `/${game}`);
  });

  it("shares your results as text with a mark for each item (a square, or an at-bat)", async () => {
    api({ [`GET /api/${game}/daily/${past}/results`]: finished(past, items) });
    const { user } = renderApp(`/${game}/daily/${past}`);
    await user.click(await screen.findByRole("button", { name: "Share" }));
    expect(await screen.findByRole("button", { name: "Copied!" })).toBeInTheDocument();
    const text = await navigator.clipboard.readText();
    expect(text.split("\n")).toEqual([
      `${game === "slice" ? "Slice" : "Ballpark"} · ${name}`,
      `640/${game === "slice" ? 500 : 1000} · Top 33%`,
      game === "slice" ? `🟩${"🟥".repeat(items - 1)}` : ["HR", ...Array(items - 1).fill("1B")].join(" · "),
      `${window.location.origin}/${game}`,
    ]);
  });

  it("uses the phone's share sheet where there is one", async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", Object.assign(Object.create(navigator), { share }));
    api({ [`GET /api/${game}/daily/${past}/results`]: finished(past, items) });
    const { user } = renderApp(`/${game}/daily/${past}`);
    await user.click(await screen.findByRole("button", { name: "Share" }));
    await waitFor(() => expect(share).toHaveBeenCalledWith({ text: expect.stringContaining(name) }));
  });

  it("says so when you're the first to play", async () => {
    api({ [`GET /api/${game}/daily/${today}/results`]: { ...finished(today, items), counts: [[640, 1]] } });
    renderApp(`/${game}/daily/${today}`);
    expect(await screen.findByText(/You're the first to play this/)).toBeInTheDocument();
  });

  it("opens your own room to play a day you haven't finished, then shows the results", async () => {
    let status: "not_played" | "finished" = "not_played";
    api({
      [`GET /api/${game}/daily/${today}/results`]: () =>
        status === "finished" ? finished(today, items) : { status, day: today, number: 9 },
    });
    localStorage.setItem(`${game}:daily-intro-seen`, "1");
    renderApp(`/${game}/daily/${today}`);
    await waitFor(() => expect(FakeWebSocket.all).toHaveLength(1));
    const ws = FakeWebSocket.last();
    expect(ws.path).toBe(`/api/${game}/daily/${today}/ws`);
    ws.accept();
    status = "finished";
    ws.receive({ type: "error", error: "finished" });
    expect(await screen.findByText("640")).toBeInTheDocument();
  });

  it("shows how it works before your first one, and starts only when you tap Start", async () => {
    api({
      [`GET /api/${game}/daily/${today}/results`]: { status: "not_played", day: today, number: 9 },
      [`GET /api/${game}/daily/leftovers`]: [{ day: today, number: 9, play: null }],
    });
    const { user } = renderApp(`/${game}/daily/${today}`);
    expect(await screen.findByRole("heading", { name: "How it works" })).toBeInTheDocument();
    expect(screen.getByText(name)).toBeInTheDocument();
    expect(FakeWebSocket.all).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Start" }));
    await waitFor(() => expect(FakeWebSocket.all).toHaveLength(1));
    expect(localStorage.getItem(`${game}:daily-intro-seen`)).toBe("1");
  });

  it("skips how it works for someone who's played one before", async () => {
    api({
      [`GET /api/${game}/daily/${today}/results`]: { status: "not_played", day: today, number: 9 },
      [`GET /api/${game}/daily/leftovers`]: [
        { day: today, number: 9, play: null },
        { day: past, number: 8, play: { finished: true, total: 300, top: 50 } },
      ],
    });
    renderApp(`/${game}/daily/${today}`);
    await waitFor(() => expect(FakeWebSocket.all).toHaveLength(1));
    expect(screen.queryByRole("heading", { name: "How it works" })).not.toBeInTheDocument();
    expect(localStorage.getItem(`${game}:daily-intro-seen`)).toBe("1");
  });

  it("has nothing for a day that isn't out, or isn't a day", async () => {
    api({ [`GET /api/${game}/daily/${addDays(today, 1)}/results`]: { status: "not_found" } });
    renderApp(`/${game}/daily/${addDays(today, 1)}`);
    expect(await screen.findByText(/^There's no .* for that day\.$/)).toBeInTheDocument();
  });

  it("says when results can't be loaded", async () => {
    api({ [`GET /api/${game}/daily/${past}/results`]: new Response("", { status: 500 }) });
    renderApp(`/${game}/daily/${past}`);
    expect(await screen.findByText(/^Couldn't load this/)).toBeInTheDocument();
  });

  it("lists every day so far, with what you did and what's left to play", async () => {
    const days: DailyLeftover[] = [
      { day: today, number: 12, play: null },
      { day: addDays(today, -1), number: 11, play: { total: null, finished: false, top: null } },
      { day: addDays(today, -2), number: 10, play: { total: 420, finished: true, top: 33 } },
      { day: addDays(today, -3), number: 9, play: null },
    ];
    api({ [`GET /api/${game}/daily/leftovers`]: days });
    const { user } = renderApp(`/${game}/${game === "slice" ? "old-pies" : "past-lineups"}`);
    const list = await screen.findByRole("list");
    const rows = within(list).getAllByRole("listitem");
    expect(rows.map((r) => r.textContent)).toEqual([
      expect.stringMatching(/Today · not played yetPlay$/),
      expect.stringMatching(/ · startedContinue$/),
      expect.stringMatching(/ · 420 · Top 33%Results$/),
      expect.stringMatching(/ · missedPlay$/),
    ]);
    await user.click(screen.getByRole("button", { name: "Not played" }));
    expect(within(screen.getByRole("list")).getAllByRole("listitem")).toHaveLength(3);
    await user.click(screen.getByRole("button", { name: "Played" }));
    await user.click(within(screen.getByRole("list")).getByRole("link", { name: "Results" }));
    expect(location.current).toBe(`/${game}/daily/${addDays(today, -2)}`);
  });

  it("congratulates you when you've played every day", async () => {
    api({ [`GET /api/${game}/daily/leftovers`]: [{ day: today, number: 1, play: { total: 5, finished: true, top: null } }] });
    const { user } = renderApp(`/${game}/${game === "slice" ? "old-pies" : "past-lineups"}`);
    await screen.findByRole("list");
    await user.click(screen.getByRole("button", { name: "Not played" }));
    expect(screen.getByText(/^You've played every .*\. Nice!$/)).toBeInTheDocument();
  });

  it("says when the list can't be loaded", async () => {
    api({ [`GET /api/${game}/daily/leftovers`]: new Response("", { status: 500 }) });
    renderApp(`/${game}/${game === "slice" ? "old-pies" : "past-lineups"}`);
    expect(await screen.findByText(/^Couldn't load the/)).toBeInTheDocument();
  });
});

it("pages through a long list", async () => {
  const days: DailyLeftover[] = Array.from({ length: 45 }, (_, i) => ({ day: addDays(today, -i), number: 45 - i, play: null }));
  api({ "GET /api/ballpark/daily/leftovers": days });
  const { user } = renderApp("/ballpark/past-lineups");
  const first = within(await screen.findByRole("list")).getAllByRole("listitem");
  expect(first[0]).toHaveTextContent("Daily lineup #45");
  await user.click(screen.getByRole("button", { name: /Next|Older|→/ }));
  expect(within(screen.getByRole("list")).getAllByRole("listitem")[0]).not.toHaveTextContent("Daily lineup #45");
  expect(location.current).toBe("/ballpark/past-lineups?page=2");
  // A day's page, and back: still on page 2.
  api({ [`GET /api/ballpark/daily/${addDays(today, -10)}/results`]: finished(addDays(today, -10), 10) });
  await user.click(within(screen.getByRole("list")).getAllByRole("link")[0]);
  await user.click(await screen.findByRole("link", { name: "← Past lineups" }));
  expect(location.current).toBe("/ballpark/past-lineups?page=2");
  expect(within(await screen.findByRole("list")).getAllByRole("listitem")[0]).toHaveTextContent("Daily lineup #35");
  // A new filter starts at page 1.
  await user.click(screen.getByRole("button", { name: "Not played" }));
  expect(location.current).toBe("/ballpark/past-lineups?show=not-played");
});

it("starts on the page in the address, or the last one if it's past the end", async () => {
  const days: DailyLeftover[] = Array.from({ length: 15 }, (_, i) => ({ day: addDays(today, -i), number: 15 - i, play: null }));
  api({ "GET /api/ballpark/daily/leftovers": days });
  renderApp("/ballpark/past-lineups?page=9");
  expect(within(await screen.findByRole("list")).getAllByRole("listitem")[0]).toHaveTextContent("Daily lineup #5");
});
