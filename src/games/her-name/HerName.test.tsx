// Her name's screens: the home cards, playing a Daily roll call (two timed rounds, then saving), Name them all, and a
// roll call's full results. The women list is a small made-up one (test/fakeWomen.ts).
import { act, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderApp } from "../../test/render";
import { api, calls, type ApiCall } from "../../test/api";
import { dailyDay } from "../../lib/daily/daily";
import type { DailyResults, DailyToday, HerNameGameResult } from "../../lib/apiTypes";
import { FAKE_WOMEN } from "./test/fakeWomen";
import { startMusic, stopMusic } from "../../lib/sound";

// Music: recorded rather than played.
vi.mock("../../lib/sound", async (original) => ({
  ...(await original<typeof import("../../lib/sound")>()),
  startMusic: vi.fn<typeof import("../../lib/sound").startMusic>(),
  stopMusic: vi.fn<typeof import("../../lib/sound").stopMusic>(),
}));

vi.mock("./women", async (original) => {
  const real = await original<typeof import("./women")>();
  return { ...real, loadWomen: () => Promise.resolve(real.parseWomen(FAKE_WOMEN)) };
});

const day = dailyDay();
const todayInfo = (play: DailyToday["play"] = null, streak = 0): DailyToday => ({
  day,
  number: 12,
  nextAt: Date.now() + 3 * 3600_000,
  players: 213,
  play,
  streak,
});

afterEach(() => {
  localStorage.clear();
  vi.mocked(startMusic).mockClear();
  vi.mocked(stopMusic).mockClear();
});

describe("the home screen", () => {
  it("offers today's roll call and your list so far", async () => {
    api({
      "GET /api/her-name/daily": todayInfo(null, 4),
      "GET /api/her-name/list": {
        named: [
          [7186, Date.now()],
          [5588, 1],
        ],
      },
    });
    renderApp("/her-name");
    expect(document.title).toBe("Her name · Yak Pack");
    expect(await screen.findByText("Roll call #12")).toBeInTheDocument();
    expect(screen.getByText(/4-day streak · 213 played/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Play" })).toHaveAttribute("href", `/her-name/daily/${day}`);
    expect(await screen.findByText("+1")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Keep going" })).toHaveAttribute("href", "/her-name/all");
  });

  it("shows your points and Top % once you've played", async () => {
    api({ "GET /api/her-name/daily": todayInfo({ total: 79, finished: true, top: 12 }), "GET /api/her-name/list": { named: [] } });
    renderApp("/her-name");
    expect(await screen.findByText("Roll call #12 · Done")).toBeInTheDocument();
    expect(screen.getByText("Top 12%")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See results" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Start your list" })).toBeInTheDocument();
  });

  it("keeps the name tags blank, with the topics a mystery, until you've played", async () => {
    api({ "GET /api/her-name/daily": todayInfo(), "GET /api/her-name/list": { named: [] } });
    renderApp("/her-name");
    expect(await screen.findByText("Topics: ?")).toBeInTheDocument();
    expect(document.querySelectorAll('[class*="nameTag"] b')).toHaveLength(0);
  });

  it("fills the name tags in straight away with names remembered from the roll call", () => {
    localStorage.setItem("her-name:card", JSON.stringify({ day, names: ["Cleopatra", "Jane Goodall", "Ada Lovelace"] }));
    api({ "GET /api/her-name/daily": () => new Promise(() => {}), "GET /api/her-name/list": { named: [] } });
    renderApp("/her-name");
    const tags = [...document.querySelectorAll('[class*="nameTag"] b')].map((b) => b.textContent);
    expect(tags).toEqual(["Ada Lovelace", "Jane Goodall", "Cleopatra"]);
  });

  it("looks up the names once if you played on another device, then remembers them", async () => {
    api({
      "GET /api/her-name/daily": todayInfo({ total: 3, finished: true, top: 12, gameId: "g_1" }),
      "GET /api/her-name/list": { named: [] },
      "GET /api/games/g_1": game(),
    });
    renderApp("/her-name");
    // The least famous of the women named: Jane Goodall, Ada Lovelace, Marie Curie.
    await waitFor(() => expect(document.querySelectorAll('[class*="nameTag"] b')).toHaveLength(3));
    expect(JSON.parse(localStorage.getItem("her-name:card")!)).toEqual({ day, names: ["Jane Goodall", "Ada Lovelace", "Marie Curie"] });
  });
});

describe("playing a roll call", () => {
  it("shows Ready? only before your first roll call", async () => {
    const start = { [`GET /api/her-name/daily/${day}/results`]: { status: "not_played", day, number: 12 } satisfies DailyResults };
    const categories = { [`POST /api/her-name/daily/${day}/start`]: { categories: ["scientists", "born-1800s", "born-before-1500"] } };
    // Played one before (on another device, say): straight into round 1, and this browser remembers.
    api({
      ...start,
      ...categories,
      "GET /api/her-name/daily/leftovers": [{ day: "2026-11-01", number: 1, play: { total: 9, finished: true } }],
    });
    const first = renderApp(`/her-name/daily/${day}`);
    expect(await screen.findByRole("heading", { name: "Scientists" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Ready?" })).not.toBeInTheDocument();
    expect(localStorage.getItem("her-name:daily-intro-seen")).toBe("1");
    first.unmount();

    // Remembered: no need to ask.
    localStorage.removeItem(`her-name-roll-call-${day}`);
    api({ ...start, ...categories });
    const before = calls.length;
    renderApp(`/her-name/daily/${day}`);
    expect(await screen.findByRole("heading", { name: "Scientists" })).toBeInTheDocument();
    expect(calls.slice(before).some((c) => c.path.endsWith("/leftovers"))).toBe(false);
  });

  it("still shows Ready? when the only roll call you've started is today's (started as it checks)", async () => {
    api({
      [`GET /api/her-name/daily/${day}/results`]: { status: "not_played", day, number: 12 } satisfies DailyResults,
      [`POST /api/her-name/daily/${day}/start`]: { categories: ["scientists", "born-1800s", "born-before-1500"] },
      "GET /api/her-name/daily/leftovers": [{ day, number: 12, play: { total: null, finished: false } }],
    });
    renderApp(`/her-name/daily/${day}`);
    expect(await screen.findByRole("heading", { name: "Ready?" })).toBeInTheDocument();
  });

  // A whole roll call, three rounds: around 3 seconds under coverage, so more than the usual 5 seconds for slower CI machines.
  it("runs three timed rounds, shows what you missed, and saves", { timeout: 20_000 }, async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let saved: unknown = null;
    api({
      [`GET /api/her-name/daily/${day}/results`]: { status: "not_played", day, number: 12 } satisfies DailyResults,
      [`POST /api/her-name/daily/${day}/start`]: { categories: ["scientists", "born-1800s", "born-before-1500"] },
      [`POST /api/her-name/daily/${day}/finish`]: (c: ApiCall) => {
        saved = c.body;
        return { gameId: "g_1", total: 3 };
      },
    });
    const { user } = renderApp(`/her-name/daily/${day}`);
    // The topic stays hidden until the clock starts.
    expect(await screen.findByRole("heading", { name: "Ready?" })).toBeInTheDocument();
    expect(screen.queryByText("Scientists")).not.toBeInTheDocument();
    // Music only while the clock runs, with the speaker button to turn it off.
    expect(startMusic).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Turn sound off" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Start round 1" }));
    expect(screen.getByRole("heading", { name: "Scientists" })).toBeInTheDocument();
    // Seen once: not next time.
    expect(localStorage.getItem("her-name:daily-intro-seen")).toBe("1");
    expect(vi.mocked(startMusic).mock.calls).toEqual([["barrioBloom"]]);

    const box = screen.getByLabelText("Name a woman: Scientists");
    await user.type(box, "marie curie{Enter}");
    await user.type(box, "Jane Goodal{Enter}");
    expect(screen.getByRole("list")).toHaveTextContent(/Jane Goodall.*Marie Curie/);
    await user.type(box, "Frida Kahlo{Enter}");
    expect(screen.getByRole("status")).toHaveTextContent("Frida Kahlo isn't on the list.");
    // A wrong guess stays in the box, to fix.
    expect(box).toHaveValue("Frida Kahlo");
    await user.clear(box);
    await user.type(box, "Taylor Swift{Enter}");
    expect(screen.getByRole("status")).toHaveTextContent(/^No one on our list goes by “Taylor Swift”\.$/);
    await user.clear(box);
    await user.type(box, "Marie Curie{Enter}");
    expect(screen.getByRole("status")).toHaveTextContent("Marie Curie is already on your list");
    expect(screen.getByText("points").previousSibling).toHaveTextContent("2");

    act(() => void vi.advanceTimersByTime(121_000));
    expect(await screen.findByText("Time's up!")).toBeInTheDocument();
    expect(stopMusic).toHaveBeenCalled();
    expect(screen.getByText("2 points")).toBeInTheDocument();
    // The best-known scientists you didn't name.
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText("Rosalind Franklin")).toBeInTheDocument();
    // Round 2 starts straight away: the intro is only before round 1.
    await user.click(screen.getByRole("button", { name: "Start round 2" }));
    expect(screen.getByRole("heading", { name: "Born in the 1800s" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Name a woman: Born in the 1800s"), "Ada Lovelace{Enter}");
    // Out of names: Give up ends the round without waiting for the clock.
    await user.click(screen.getByRole("button", { name: "Give up" }));
    expect(await screen.findByText("Time's up!")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Start round 3" }));
    await user.type(screen.getByLabelText("Name a woman: Born before 1500"), "Cleopatra{Enter}");
    act(() => void vi.advanceTimersByTime(121_000));
    expect(await screen.findByRole("button", { name: "See your results" })).toBeEnabled();
    expect(saved).toEqual({
      rounds: [
        { points: 2, named: [7186, 5582] },
        { points: 1, named: [7259] },
        { points: 1, named: [99] },
      ],
    });
    // The home card's name tags: the three least famous women named.
    await waitFor(() =>
      expect(JSON.parse(localStorage.getItem("her-name:card")!).names).toEqual(["Cleopatra", "Jane Goodall", "Ada Lovelace"]),
    );
  });

  it("goes straight from the last round to the results", async () => {
    localStorage.setItem(
      `her-name-roll-call-${day}`,
      JSON.stringify({
        categories: ["singers", "comedians", "scientists"],
        round: 2,
        phase: "play",
        endsAt: Date.now() - 1000,
        named: [[], [], [7186]],
      }),
    );
    api({
      [`GET /api/her-name/daily/${day}/results`]: { status: "in_progress", day, number: 12 } satisfies DailyResults,
      [`POST /api/her-name/daily/${day}/finish`]: { gameId: "g_1", total: 2 },
    });
    const { user } = renderApp(`/her-name/daily/${day}`);
    expect(await screen.findByText("Time's up!")).toBeInTheDocument();
    expect(screen.getByText("Hard")).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "See your results" }));
    await waitFor(() => expect(calls.filter((c) => c.path.endsWith("/results")).length).toBeGreaterThan(1));
    expect(localStorage.getItem(`her-name-roll-call-${day}`)).toBeNull();
    // The Woman of the day is on the results, not a screen of her own before them.
    expect(calls.some((c) => c.path.endsWith("/woman"))).toBe(false);
  });

  it("carries on where you were after a reload", async () => {
    localStorage.setItem(
      `her-name-roll-call-${day}`,
      JSON.stringify({
        categories: ["scientists", "born-1800s", "born-before-1500"],
        round: 1,
        phase: "play",
        endsAt: Date.now() + 60_000,
        named: [[7186], [], []],
      }),
    );
    api({ [`GET /api/her-name/daily/${day}/results`]: { status: "in_progress", day, number: 12 } satisfies DailyResults });
    renderApp(`/her-name/daily/${day}`);
    expect(await screen.findByRole("heading", { name: "Born in the 1800s" })).toBeInTheDocument();
    expect(screen.getByLabelText(/^6[01] seconds left$/)).toBeInTheDocument();
    expect(calls.some((c) => c.path.endsWith("/start"))).toBe(false);
  });
});

it("shares a roll call with hearts for each tier, and no topics", async () => {
  api({
    "GET /api/her-name/daily": todayInfo({ total: 3, finished: true, top: 1 }),
    "GET /api/her-name/list": { named: [] },
    [`GET /api/her-name/daily/${day}/results`]: {
      status: "finished",
      day,
      number: 12,
      total: 3,
      counts: [[3, 1]],
      items: [
        { id: "scientists", title: "Scientists", score: 2, counts: [[2, 1]] },
        { id: "born-1800s", title: "Born in the 1800s", score: 1, counts: [[1, 1]] },
      ],
      gameId: "g_1",
    } satisfies DailyResults,
    "GET /api/games/g_1": game(),
  });
  const { user } = renderApp("/her-name");
  await user.click(await screen.findByRole("button", { name: "Share" }));
  expect(await screen.findByRole("button", { name: "Copied!" })).toBeInTheDocument();
  expect(await navigator.clipboard.readText()).toBe(`Her name #12 · 3 points\n🤍3 🩷0 ❤️0 ❤️‍🔥0\n${window.location.origin}/her-name`);
});

it("shows each round's level and the Woman of the day on the results", async () => {
  api({
    [`GET /api/her-name/daily/${day}/results`]: {
      status: "finished",
      day,
      number: 12,
      total: 3,
      counts: [[3, 1]],
      items: [
        { id: "singers", title: "Singers", score: 2, counts: [[2, 1]] },
        { id: "comedians", title: "Comedians", score: 1, counts: [[1, 1]] },
        { id: "scientists", title: "Scientists", score: 0, counts: [[0, 1]] },
      ],
      gameId: "g_1",
    } satisfies DailyResults,
    "GET /api/games/g_1": game(),
    [`GET /api/her-name/daily/${day}/woman`]: {
      woman: {
        id: 99,
        name: "Cleopatra",
        description: "Queen of Egypt",
        summary: "The last active ruler of the Ptolemaic Kingdom.",
        photo: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Cleopatra.jpg",
        credit: "Someone, CC BY-SA 4.0",
        photoPage: "https://commons.wikimedia.org/wiki/File:Cleopatra.jpg",
        url: "https://en.wikipedia.org/wiki/Cleopatra",
      },
      named: 1,
      players: 1,
    },
  });
  renderApp(`/her-name/daily/${day}`);
  expect(await screen.findByRole("heading", { name: "Cleopatra" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Round by round" })).toHaveAttribute("href", "/her-name/results/g_1");
  expect(screen.getByText("Easy")).toBeInTheDocument();
  expect(screen.getByText("Medium")).toBeInTheDocument();
  expect(screen.getByText("Hard")).toBeInTheDocument();
  // The only player: no percentage yet.
  expect(screen.getByText("You missed her")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Photo: Someone, CC BY-SA 4.0" })).toHaveAttribute(
    "href",
    "https://commons.wikimedia.org/wiki/File:Cleopatra.jpg",
  );
});

function game(): HerNameGameResult {
  return {
    id: "g_1",
    gameType: "her-name",
    day,
    number: 12,
    total: 3,
    finishedAt: 1,
    isYou: true,
    rounds: [
      { category: "scientists", title: "Scientists", points: 2, named: [7186, 5582] },
      { category: "born-1800s", title: "Born in the 1800s", points: 1, named: [7259] },
      { category: "scientists", title: "Scientists again", points: 0, named: [] },
    ],
  };
}

it("shows a roll call in full: each round's names and best-known misses", async () => {
  api({ "GET /api/games/g_1": game() });
  const { user } = renderApp("/her-name/results/g_1");
  expect(await screen.findByText("3 points")).toBeInTheDocument();
  const round1 = screen.getByText("Scientists").closest("section")!;
  expect(within(round1).getByText("2 named")).toBeInTheDocument();
  // Rounds start open: a tap closes one, and another opens it again.
  const toggle = within(round1).getByRole("button", { expanded: true });
  await user.click(toggle);
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  expect(within(round1).queryByText("Ada Lovelace")).not.toBeInTheDocument();
  await user.click(toggle);
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  expect(
    within(round1)
      .getAllByRole("listitem")
      .map((li) => li.firstChild?.textContent),
  ).toEqual(["Marie Curie", "Jane Goodall"]);
  expect(within(round1).getByText("Ada Lovelace")).toBeInTheDocument();
  // A round with nobody named says so, rather than sitting empty.
  const round3 = screen.getByText("Scientists again").closest("section")!;
  expect(within(round3).getByText("No names this round.")).toBeInTheDocument();
});

it("shows each round's level and Top %, once the day's scores are in", async () => {
  api({
    "GET /api/games/g_1": game(),
    [`GET /api/her-name/daily/${day}/results`]: {
      status: "finished",
      day,
      number: 12,
      total: 3,
      counts: [
        [1, 3],
        [3, 1],
      ],
      items: [
        {
          id: "scientists",
          title: "Scientists",
          score: 2,
          counts: [
            [0, 3],
            [2, 1],
          ],
        },
        {
          id: "born-1800s",
          title: "Born in the 1800s",
          score: 1,
          counts: [
            [1, 1],
            [5, 3],
          ],
        },
        { id: "scientists", title: "Scientists again", score: 0, counts: [[0, 4]] },
      ],
      gameId: "g_1",
    } satisfies DailyResults,
  });
  renderApp("/her-name/results/g_1");
  expect(await screen.findByText("3 points")).toBeInTheDocument();
  // Each round's Top %, not the whole roll call's: that's on the day's results.
  expect(screen.queryByText(/of 4 players/)).not.toBeInTheDocument();
  const round1 = screen.getByText("Scientists").closest("section")!;
  expect(within(round1).getByText("Round 1 · Hard")).toBeInTheDocument();
  expect(await within(round1).findByText("Top 1%")).toBeInTheDocument();
  const round2 = screen.getByText("Born in the 1800s").closest("section")!;
  expect(within(round2).getByText("Round 2 · Hard")).toBeInTheDocument();
  expect(within(round2).getByText("Top 100%")).toBeInTheDocument();
});

describe("Name them all", () => {
  it("adds anyone, once, and saves them in a batch", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api({ "GET /api/her-name/list": { named: [[99, 1]] }, "POST /api/her-name/list": { ok: true } });
    const { user } = renderApp("/her-name/all");
    const box = await screen.findByLabelText("Name a woman");
    expect(screen.getByRole("button", { name: "All 1" })).toHaveAttribute("aria-pressed", "true");
    // Music the whole time you're here, with the speaker button to turn it off.
    expect(vi.mocked(startMusic).mock.calls).toEqual([["barrioBloom"]]);
    expect(screen.getByRole("button", { name: "Turn sound off" })).toBeInTheDocument();
    // A save with nothing waiting yet (on opening) mustn't stop later ones.
    act(() => void vi.advanceTimersByTime(3500));
    await user.type(box, "Beyonce{Enter}");
    await user.type(box, "Frida Kahlo{Enter}");
    await user.type(box, "Cleopatra{Enter}");
    expect(screen.getByRole("status")).toHaveTextContent("Cleopatra is already on your list");
    // Your list, newest first, with the one just named highlighted.
    expect(screen.getAllByRole("listitem").map((li) => li.firstChild?.textContent)).toEqual(["Frida Kahlo", "Beyoncé", "Cleopatra"]);
    expect(screen.getByText("named").previousSibling).toHaveTextContent("3");
    act(() => void vi.advanceTimersByTime(3500));
    await waitFor(() =>
      expect(calls.find((c) => c.method === "POST" && c.path === "/api/her-name/list")?.body).toEqual({ ids: [36153, 5588] }),
    );
  });
});
