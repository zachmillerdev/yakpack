// The site's own pages: the homepage, The Yak Pack and the not-found page.
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp, location } from "../test/render";
import { PUZZLES } from "../games/think-twice/puzzles";

describe("the homepage", () => {
  it("links to The Yak Pack, listing its games", async () => {
    const { user } = renderApp("/");
    expect(document.title).toBe("Zach Miller");
    expect(screen.getByRole("heading", { level: 1, name: "Zach Miller" })).toBeInTheDocument();
    const card = screen.getByRole("link", { name: /The Yak Pack/ });
    expect(card).toHaveTextContent("Slice · Ballpark · Think Twice");
    await user.click(card);
    expect(location.current).toBe("/games");
  });
});

describe("The Yak Pack", () => {
  it("shows a card for each game, linking to it", async () => {
    const { user } = renderApp("/games");
    expect(document.title).toBe("The Yak Pack");
    const cards = screen.getAllByRole("link", { name: /Play →/ });
    expect(cards.map((c) => within(c).getByRole("heading").textContent)).toEqual(["Slice", "Ballpark", "Think Twice"]);
    expect(cards[1]).toHaveTextContent(/Up to 8 players/);
    await user.click(cards[2]);
    expect(location.current).toBe("/games/think-twice");
  });

  it("shows how many puzzles you've solved", () => {
    localStorage.setItem("think-twice-v1", JSON.stringify({ results: { [PUZZLES[0].id]: { status: "right" } } }));
    renderApp("/games");
    expect(screen.getByText(`1/${PUZZLES.length} solved`)).toBeInTheDocument();
  });
});

it("says when there's no page at an address", () => {
  renderApp("/nowhere");
  expect(screen.getByRole("heading", { name: "This yak wandered off" })).toBeInTheDocument();
  expect(document.title).toBe("Page not found · Zach Miller");
  expect(screen.getByRole("link", { name: "play a game" })).toHaveAttribute("href", "/games");
});
