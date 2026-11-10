export const CATEGORIES = ["Probability", "Game theory", "Logic", "Math", "Lateral"] as const;
export type Category = (typeof CATEGORIES)[number];

export const DIFFICULTIES = ["Easy", "Medium", "Hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

/**
 * One puzzle. The HTML fields (question, explanation, walkthrough) are trusted markup written
 * by us and rendered as-is. Useful classes: <span class="math">, <div class="tbl"><table>…,
 * <p class="cards"><span>E</span>… and <b> for the question sentence.
 */
export interface Puzzle {
  /** Stable id. Saved progress is keyed by it, so never change an existing one. */
  id: string;
  title: string;
  category: Category;
  difficulty: Difficulty;
  /** The setup and the question (HTML). Only the question itself goes in <b>. */
  question: string;
  hints: string[];
  /** The short answer shown in the answer box. Keep it to a few words. */
  answer: string;
  /** A short explanation (HTML), shown under the answer box. */
  explanation: string;
  /** The full step-by-step walkthrough (HTML). */
  walkthrough: string;
  /** One line on what the puzzle tests. */
  tests: string;
  /** Instructions for the grader: the reference answer and what counts as correct, partial or incorrect. Never shown to players. */
  gradingNotes: string;
}
