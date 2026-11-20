// The answer reveal (RevealPanel.tsx): your at-bat flies first, then the call and everyone's scores show.
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import RevealPanel, { type RevealRow } from "./RevealPanel";

const BASE = {
  prompt: "How tall is the Statue of Liberty, heel to head, in feet?",
  unit: "count" as const,
  answer: 111,
  answerText: "About 111 feet",
  explanation: "From her heel to the top of her head.",
  source: { label: "NPS", url: "https://www.nps.gov/stli" },
  actions: null,
};

function reveal(you: Partial<RevealRow>, others: RevealRow[] = []) {
  const rows: RevealRow[] = [
    { id: "me", name: "Zach", guess: 120, points: 95, isYou: true, total: 95, ...you },
    ...others.map((o) => ({ ...o, total: o.points })),
  ];
  return render(<RevealPanel {...BASE} rows={rows} celebrate={rows[0].points === 100} />);
}

/** Turn reduced motion on, so the ball lands straight away. */
function reduceMotion() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("reduce"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }));
}

afterEach(() => vi.unstubAllGlobals());

describe("your at-bat", () => {
  it("keeps the scores back until the ball lands, then makes the call", async () => {
    reveal({}, [{ id: "a", name: "Ann", guess: 300, points: 30 }]);
    // Hidden (not just invisible) while the ball flies.
    expect(screen.getByRole("table", { hidden: true })).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByText("Triple!")).toBeNull();
    expect(await screen.findByText("Triple!", {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByText("Too high by 8%")).toBeInTheDocument();
    expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "false");
  });

  it.each([
    [{ guess: 150, points: 60 }, "Double!", "Too high by 35%"],
    [{ guess: 20, points: 3 }, "Single", "5.6× too low"],
  ])("calls each hit", (you, call, howFar) => {
    reduceMotion();
    reveal(you);
    expect(screen.getByText(call)).toBeInTheDocument();
    expect(screen.getByText(howFar)).toBeInTheDocument();
  });

  it("strikes you out with no guess, without saying how far off", () => {
    reduceMotion();
    const { container } = reveal({ guess: null, points: 0 });
    expect(screen.getByText("Struck out")).toBeInTheDocument();
    expect(container.querySelector("[data-result='K'] circle")).not.toBeNull();
    expect(screen.queryByText(/too (high|low)/)).toBeNull();
  });

  it("strikes you out for a guess worth 0 points, saying how far off it was", () => {
    reduceMotion();
    reveal({ guess: 2000, points: 0 });
    expect(screen.getByText("Struck out")).toBeInTheDocument();
    expect(screen.getByText("18× too high")).toBeInTheDocument();
  });

  it("leaves a home run's call to the celebration", () => {
    reduceMotion();
    reveal({ guess: 111, points: 100 });
    expect(screen.getAllByText("Home run!")).toHaveLength(1);
    expect(screen.getByText("Spot on")).toBeInTheDocument();
  });

  it("tags everyone's at-bat in the table", () => {
    reduceMotion();
    reveal({}, [
      { id: "a", name: "Ann", guess: 111, points: 100 },
      { id: "b", name: "Bob", guess: null, points: 0 },
      { id: "c", name: "Cat", guess: 160, points: 55 },
    ]);
    const tags = screen
      .getAllByRole("row")
      .slice(1)
      .map((r) => r.querySelector("[data-result]")!.textContent);
    expect(tags).toEqual(["HR", "3B", "2B", "K"]);
  });
});

it("shows the scores straight away when you're watching, not playing", () => {
  render(<RevealPanel {...BASE} rows={[{ id: "a", name: "Ann", guess: 100, points: 70 }]} />);
  expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "false");
  expect(screen.queryByRole("img")).toBeNull();
});
