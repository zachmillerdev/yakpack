// The site's own pages: Yak Pack (the home page) and the not-found page.
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp, location } from "../test/render";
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

  it("says how to play on a TV (its address, opened on the TV), and links there for a TV that's already here", async () => {
    const { user } = renderApp("/");
    const box = screen.getByRole("region", { name: "Playing together on a TV?" });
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
