// Which sounds the answer reveal plays, and when: the bat's crack (or a strikeout's pitch) as the ball takes off, how
// close you were once it lands, and a home run's fanfare with the celebration.
import { render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import RevealPanel from "./RevealPanel";

const played = vi.hoisted(() => [] as string[]);
vi.mock("../../../lib/sound", () => ({ play: (name: string) => played.push(name) }));

const reveal = (guess: number | null, points: number) =>
  render(
    <RevealPanel
      prompt="How tall?"
      unit="count"
      answer={111}
      answerText="111"
      explanation=""
      source={{ label: "NPS", url: "https://www.nps.gov" }}
      actions={null}
      celebrate={points === 100}
      rows={[{ id: "me", name: "Zach", guess, points, isYou: true }]}
    />,
  );

beforeEach(() => {
  played.length = 0;
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("reduce"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }));
});
afterEach(() => vi.unstubAllGlobals());

it.each([
  [150, 60, ["batCrack", "okay"]],
  [115, 95, ["batCrack", "close"]],
  [20, 3, ["batCrack", "wayOff"]],
  [111, 100, ["batCrack", "homeRun"]],
  [null, 0, ["strike"]],
  [5000, 0, ["strike"]],
])("guess %s with %i points plays %j", (guess, points, sounds) => {
  reveal(guess, points);
  expect(played).toEqual(sounds);
});

it("plays the crack as the ball takes off, and the rest only once it lands", async () => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
  reveal(150, 60);
  expect(played).toEqual(["batCrack"]);
  await vi.waitFor(() => expect(played).toEqual(["batCrack", "okay"]), { timeout: 3000 });
});
