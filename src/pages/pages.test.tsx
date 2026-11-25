// The site's own pages: Yak Pack (the home page) and the not-found page.
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp, location } from "../test/render";
import { api } from "../test/api";
import { dailyDay } from "../lib/daily/daily";
import type { DailyOverview } from "../lib/apiTypes";
import { PUZZLES } from "../games/think-twice/puzzles";

it("sends the old /games/… addresses to the new ones", () => {
  renderApp("/games/ballpark/history?x=1");
  expect(location.current).toBe("/ballpark/history?x=1");
});

describe("Yak Pack", () => {
  it("shows a card for each game, linking to it", async () => {
    const { user } = renderApp("/");
    expect(document.title).toBe("Yak Pack");
    const cards = screen.getAllByRole("link", { name: /Play →/ });
    expect(cards.map((c) => within(c).getByRole("heading").textContent)).toEqual([
      "Slice",
      "Ballpark",
      "Dibs",
      "Offside",
      "Her name",
      "Think Twice",
    ]);
    expect(cards[1]).toHaveTextContent(/Up to 8 players/);
    await user.click(cards[5]);
    expect(location.current).toBe("/think-twice");
  });

  it("shows each card's ways to play", () => {
    renderApp("/");
    const cards = screen.getAllByRole("link", { name: /Play →/ });
    const modes = (i: number) => within(within(cards[i]).getByRole("list", { name: "Ways to play" })).getAllByRole("listitem");
    expect(modes(0).map((m) => m.textContent)).toEqual(["Daily", "Friends", "TV"]);
    expect(modes(3).map((m) => m.textContent)).toEqual(["Daily", "Friends"]);
    expect(modes(4).map((m) => m.textContent)).toEqual(["Daily", "Solo"]);
    expect(modes(5).map((m) => m.textContent)).toEqual(["Solo"]);
  });

  it("shows today's puzzles, with what you've played and your streak, each opening its daily", async () => {
    const day = dailyDay();
    const overview: DailyOverview = {
      day,
      games: [
        { game: "slice", number: 10, status: "finished" },
        { game: "ballpark", number: 9, status: "started" },
        { game: "dibs", number: 8, status: "not_played" },
        { game: "offside", number: 5, status: "not_played" },
        { game: "her-name", number: 8, status: "not_played" },
      ],
      streak: 4,
    };
    api({ "GET /api/daily": overview });
    const { user } = renderApp("/");
    const box = screen.getByRole("region", { name: "Today's puzzles" });
    expect(await within(box).findByText("🔥 4 days")).toBeInTheDocument();
    const tiles = within(box).getAllByRole("link");
    expect(tiles.map((t) => t.getAttribute("aria-label"))).toEqual([
      "Slice: Done",
      "Ballpark: Continue",
      "Dibs: Play",
      "Offside: Play",
      "Her name: Play",
    ]);
    expect(tiles[4]).toHaveAttribute("href", `/her-name/daily/${day}`);
    await user.click(tiles[2]);
    expect(location.current).toBe(`/dibs/daily/${day}`);
  });

  it("shows no streak before you have one", async () => {
    api({ "GET /api/daily": { day: dailyDay(), games: [{ game: "slice", number: 1, status: "not_played" }], streak: 0 } });
    renderApp("/");
    const box = screen.getByRole("region", { name: "Today's puzzles" });
    expect(await within(box).findByRole("link", { name: "Slice: Play" })).toBeInTheDocument();
    expect(within(box).queryByText(/🔥/)).not.toBeInTheDocument();
  });

  it("creates a room (Slice to start with) as the name you've used before", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    api({ "POST /api/slice/rooms": { code: "KQTR" } });
    const { user } = renderApp("/");
    const box = screen.getByRole("region", { name: "Play with friends" });
    await user.click(within(box).getByRole("button", { name: "Create a room" }));
    await waitFor(() => expect(location.current).toBe("/slice?room=KQTR"));
  });

  it("asks for a name first if it doesn't know yours", async () => {
    api({ "POST /api/slice/rooms": { code: "KQTR" } });
    const { user } = renderApp("/");
    const create = screen.getByRole("button", { name: "Create a room" });
    await user.click(create);
    expect(location.current).toBe("/");
    await user.click(create);
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a name so other players know who you are.");
    await user.type(screen.getByLabelText("Your name"), "Bob{Enter}");
    await waitFor(() => expect(location.current).toBe("/slice?room=KQTR"));
    expect(localStorage.getItem("ballpark:name")).toBe('"Bob"');
  });

  it("says when a room can't be created", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    api({ "POST /api/slice/rooms": new Response("", { status: 429 }) });
    const { user } = renderApp("/");
    await user.click(screen.getByRole("button", { name: "Create a room" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/created several rooms/);
  });

  it("joins a room by its code, in whichever game it's in", async () => {
    api({ "GET /api/rooms/QETC": { game: "dibs", code: "QETC" } });
    const { user } = renderApp("/");
    const code = screen.getByRole("textbox", { name: "Join a game" });
    await user.type(code, "ab");
    await user.click(screen.getByRole("button", { name: "Join" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Room codes are 4 letters.");
    await user.clear(code);
    await user.type(code, "zzzz{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent("No room with that code.");
    await user.clear(code);
    await user.type(code, "qetc{Enter}");
    await screen.findByRole("heading", { name: /^Join room/ });
    expect(location.current).toBe("/dibs?room=QETC");
  });

  it("says how to play on a TV (its address, opened on the TV), and links there for a TV that's already here", async () => {
    const { user } = renderApp("/");
    const box = screen.getByRole("region", { name: "Play with friends" });
    expect(within(box).getAllByText(`${window.location.host}/tv`).length).toBeGreaterThan(0);
    await user.click(within(box).getByRole("link", { name: "Open it here →" }));
    expect(location.current).toBe("/tv");
  });

  it("shows how many puzzles you've solved", () => {
    localStorage.setItem("think-twice-v1", JSON.stringify({ results: { [PUZZLES[0].id]: { status: "right" } } }));
    renderApp("/");
    expect(screen.getByText(`1/${PUZZLES.length} solved`)).toBeInTheDocument();
  });
});

it("says when there's no page at an address", () => {
  renderApp("/nowhere");
  expect(screen.getByRole("heading", { name: "This yak wandered off" })).toBeInTheDocument();
  expect(document.title).toBe("Page not found · Yak Pack");
  expect(screen.getByRole("link", { name: "Play a game" })).toHaveAttribute("href", "/");
});
