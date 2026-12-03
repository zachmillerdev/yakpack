// Think Twice: answering a puzzle (graded by Claude through /api/grade, faked here), marking your own answer when
// grading isn't possible, hints, skipping, filters, the answer sheet, and progress kept in this browser.
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "../../test/render";
import { api, calls } from "../../test/api";
import { CATEGORIES, DIFFICULTIES, PUZZLES } from "./puzzles";
import { PUZZLE_COUNT } from "./puzzleCount";

const [first, second] = PUZZLES;
const saved = () =>
  JSON.parse(localStorage.getItem("think-twice-v1") ?? "{}") as { results?: Record<string, { status: string; right: boolean }> };

async function answer(user: ReturnType<typeof renderApp>["user"], text = "It's 17 because of reasons.") {
  await user.type(screen.getByLabelText("Your answer"), text);
  await user.click(screen.getByRole("button", { name: "Submit answer" }));
}

it("keeps the home page's puzzle count in step with the puzzles", () => {
  expect(PUZZLE_COUNT).toBe(PUZZLES.length);
});

describe("answering a puzzle", () => {
  it("opens the first puzzle, and asks for an answer before grading", async () => {
    const { user } = renderApp("/think-twice");
    expect(screen.getByRole("heading", { name: first.title })).toBeInTheDocument();
    expect(screen.getByText("Q01")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Submit answer" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Write your answer first.");
  });

  it("sends the answer to be graded, shows the verdict and the answer, and saves it", async () => {
    api({ "POST /api/grade": { verdict: "correct", feedback: "Nicely reasoned." } });
    const { user } = renderApp("/think-twice");
    await answer(user);
    expect(await screen.findByText("Correct. Nicely reasoned.")).toBeInTheDocument();
    expect(calls.find((c) => c.path === "/api/grade")?.body).toEqual({ id: first.id, answer: "It's 17 because of reasons." });
    expect(screen.getByText(first.answer)).toBeInTheDocument();
    expect(saved().results?.[first.id]).toMatchObject({ status: "right", right: true });
    expect(screen.getByRole("button", { name: `Question 1: ${first.title}, correct` })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next puzzle →" }));
    expect(screen.getByRole("heading", { name: second.title })).toBeInTheDocument();
  });

  it.each([
    [{ verdict: "partial", feedback: "Half there." }, "Partly correct. Half there."],
    [{ verdict: "incorrect", feedback: "Not quite." }, "Incorrect. Not quite."],
  ])("shows a partly right or wrong verdict", async (reply, shown) => {
    api({ "POST /api/grade": reply });
    const { user } = renderApp("/think-twice");
    await answer(user);
    expect(await screen.findByText(shown)).toBeInTheDocument();
  });

  it.each([
    [new Response("", { status: 429 }), "You're submitting answers quickly."],
    [new Response("", { status: 503 }), "Grading isn't available right now"],
    [new Response("", { status: 502 }), "Your answer couldn't be graded this time"],
    [{ verdict: "maybe" }, "Your answer couldn't be graded this time"],
  ])("lets you mark it yourself when it can't be graded", async (reply, message) => {
    api({ "POST /api/grade": reply });
    const { user } = renderApp("/think-twice");
    await answer(user);
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByText(first.answer)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Partly correct" }));
    expect(saved().results?.[first.id]).toMatchObject({ status: "partial" });
  });

  it("stops asking for grades once grading is off, until the page reloads", async () => {
    api({ "POST /api/grade": new Response("", { status: 404 }) });
    const { user } = renderApp("/think-twice");
    await answer(user);
    await user.click(await screen.findByRole("button", { name: "Incorrect" }));
    await user.click(screen.getByRole("button", { name: "Next puzzle →" }));
    await answer(user, "Another answer.");
    expect(screen.getByRole("alert")).toHaveTextContent("Grading isn't available right now");
    expect(calls.filter((c) => c.path === "/api/grade")).toHaveLength(1);
  });

  it("can cancel grading, or mark it yourself while waiting", async () => {
    let release!: (r: Response) => void;
    api({ "POST /api/grade": () => new Promise<Response>((r) => (release = r)) });
    const { user } = renderApp("/think-twice");
    await answer(user);
    expect(screen.getByRole("status")).toHaveTextContent("Grading your answer…");
    await user.click(screen.getByRole("button", { name: "Mark it myself" }));
    await user.click(screen.getByRole("button", { name: "Correct" }));
    release(new Response(JSON.stringify({ verdict: "incorrect", feedback: "Late." })));
    await waitFor(() => expect(saved().results?.[first.id]).toMatchObject({ status: "right" }));
    expect(screen.queryByText("Incorrect. Late.")).toBeNull();
  });

  it("shows hints one at a time, and the answer if you give up", async () => {
    const { user } = renderApp("/think-twice");
    for (let i = 0; i < first.hints.length; i++) await user.click(screen.getByRole("button", { name: "Show a hint" }));
    for (const h of first.hints) expect(screen.getByText(h)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "No more hints" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Show answer" }));
    expect(screen.getByText(first.answer)).toBeInTheDocument();
    expect(saved().results?.[first.id]).toMatchObject({ status: "shown" });
  });

  it("works from the keyboard: H for a hint, Ctrl+Enter to submit, N for the next one", async () => {
    api({ "POST /api/grade": { verdict: "correct", feedback: "" } });
    const { user } = renderApp("/think-twice");
    await user.keyboard("h");
    expect(screen.getByText(first.hints[0])).toBeInTheDocument();
    await user.type(screen.getByLabelText("Your answer"), "Because.");
    await user.keyboard("{Control>}{Enter}{/Control}");
    expect(await screen.findByText(first.answer)).toBeInTheDocument();
    await user.keyboard("n");
    expect(screen.getByRole("heading", { name: second.title })).toBeInTheDocument();
  });

  it("skips to the next puzzle", async () => {
    const { user } = renderApp("/think-twice");
    await user.click(screen.getByRole("button", { name: "Skip" }));
    expect(screen.getByRole("heading", { name: second.title })).toBeInTheDocument();
  });
});

describe("progress and the answer sheet", () => {
  it("picks up where you left off, and says how the last try went", async () => {
    localStorage.setItem("think-twice-v1", JSON.stringify({ results: { [first.id]: { right: true } } }));
    const { user } = renderApp("/think-twice");
    expect(screen.getByRole("heading", { name: second.title })).toBeInTheDocument();
    expect(screen.getByText(/Answer sheet · 1 correct/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: `Question 1: ${first.title}, correct` }));
    expect(screen.getByText("retry · last time ✓")).toBeInTheDocument();
  });

  it("resets everything, after asking", async () => {
    localStorage.setItem("think-twice-v1", JSON.stringify({ results: { [first.id]: { status: "wrong" } } }));
    const { user } = renderApp("/think-twice");
    await user.click(screen.getByRole("button", { name: "Reset progress" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Reset progress" }));
    await user.click(screen.getByRole("button", { name: "Yes, reset" }));
    expect(screen.getByText(/0 correct · 0 partly correct · 0 incorrect · 0 revealed/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: first.title })).toBeInTheDocument();
  });
});

describe("filters", () => {
  const category = PUZZLES[PUZZLES.length - 1].category;
  const inCategory = PUZZLES.filter((p) => p.category === category);

  it("shows only puzzles in a category", async () => {
    const { user } = renderApp("/think-twice");
    await user.click(
      within(screen.getByRole("group", { name: "Category" })).getByRole("button", { name: new RegExp(`^${category} \\d+$`) }),
    );
    expect(screen.getByRole("heading", { name: inCategory[0].title })).toBeInTheDocument();
  });

  it("says when a set is done, and lets you retry the ones you missed", async () => {
    const results = Object.fromEntries(inCategory.map((p, i) => [p.id, { status: i === 0 ? "wrong" : "right" }]));
    localStorage.setItem("think-twice-v1", JSON.stringify({ results }));
    const { user } = renderApp("/think-twice");
    await user.click(
      within(screen.getByRole("group", { name: "Category" })).getByRole("button", { name: new RegExp(`^${category} \\d+$`) }),
    );
    expect(screen.getByText(`${inCategory.length - 1} / ${inCategory.length}`)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retry the ones I didn't get" }));
    expect(screen.getByRole("heading", { name: inCategory[0].title })).toBeInTheDocument();
  });

  it("says when nothing matches", async () => {
    const empty = CATEGORIES.flatMap((c) => DIFFICULTIES.map((d) => [c, d] as const)).find(
      ([c, d]) => !PUZZLES.some((p) => p.category === c && p.difficulty === d),
    );
    expect(empty).toBeDefined();
    const [c, d] = empty!;
    const { user } = renderApp("/think-twice");
    await user.click(within(screen.getByRole("group", { name: "Category" })).getByRole("button", { name: new RegExp(`^${c} \\d+$`) }));
    const level = within(screen.getByRole("group", { name: "Difficulty" })).getByRole("button", { name: d });
    await user.click(level);
    expect(level).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("No puzzles match this category and difficulty. Pick a different combination above.")).toBeInTheDocument();
    // Pressing it again goes back to any difficulty.
    await user.click(level);
    expect(level).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByText(/No puzzles match/)).not.toBeInTheDocument();
  });
});
