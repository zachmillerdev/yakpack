export type Verdict = "correct" | "partial" | "incorrect";

export interface Grade {
  verdict: Verdict;
  feedback: string;
}

/**
 * Why grading failed:
 * - cancelled: the player pressed Cancel
 * - unavailable: the server has no grader (no API key, or no server at all, e.g. `vite` on its own)
 * - rate_limited: this visitor sent too many answers in the last minute
 * - failed: anything else (Anthropic error, network blip); the next answer tries again
 */
export type GradeErrorCode = "cancelled" | "unavailable" | "rate_limited" | "failed";

export class GradeError extends Error {
  constructor(public code: GradeErrorCode) {
    super(code);
  }
}

const VERDICTS: Verdict[] = ["correct", "partial", "incorrect"];

/** Ask the Worker at /api/grade to grade an answer. */
export async function gradeAnswer(puzzleId: string, answer: string, signal: AbortSignal): Promise<Grade> {
  let res: Response;
  try {
    res = await fetch("/api/grade", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: puzzleId, answer }),
      signal,
    });
  } catch (err) {
    throw new GradeError(err instanceof DOMException && err.name === "AbortError" ? "cancelled" : "unavailable");
  }
  if (res.status === 429) throw new GradeError("rate_limited");
  if ([404, 405, 503].includes(res.status)) throw new GradeError("unavailable");
  if (!res.ok) throw new GradeError("failed");

  const data = (await res.json().catch(() => null)) as Partial<Grade> | null;
  if (!data || !VERDICTS.includes(data.verdict as Verdict)) throw new GradeError("failed");
  return { verdict: data.verdict as Verdict, feedback: String(data.feedback ?? "") };
}

export const GRADE_ERROR_MESSAGES: Record<Exclude<GradeErrorCode, "cancelled">, string> = {
  unavailable: "Grading isn't available right now, so mark this one yourself.",
  rate_limited: "You're submitting answers quickly. Wait a minute before the next one, or mark this one yourself.",
  failed: "Your answer couldn't be graded this time, so mark it yourself.",
};
