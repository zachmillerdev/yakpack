import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "widgets",
  title: "Widget machines",
  category: "Logic",
  difficulty: "Easy",
  question: `<p>In a factory, 5 identical machines working at the same time make 5 widgets in 5 minutes. Every machine works at the same steady speed, and the machines don't help or slow each other down.</p>
<p><b>How long would it take 100 of these machines to make 100 widgets?</b></p>
`,
  hints: [
    "How long does 1 machine take to make 1 widget?"
  ],
  answer: "5 minutes",
  explanation: `<p>Each machine makes 1 widget in 5 minutes. 100 machines working in parallel make 100 widgets in the same 5 minutes.</p>
`,
  walkthrough: `<ol>
<li>Find the rate of 1 machine. 5 machines make 5 widgets in 5 minutes, so each machine makes 1 widget in 5 minutes.</li>
<li>100 machines run side by side, each making 1 widget in 5 minutes.</li>
<li>After 5 minutes you have 100 widgets.</li>
</ol>
<p>General formula: <span class="math">time = widgets ÷ (machines × rate per machine)</span> = <span class="math">100 ÷ (100 × 1/5) = 5 minutes</span>.</p>
<p>Why 100 is tempting. The question is set up as a pattern: 5, 5, 5 becomes 100, 100, 100. Adding machines and adding widgets at the same rate cancels out, so the time stays the same.</p>
<p>Try a variation: how long would 100 machines take to make 500 widgets? Each machine makes 5 widgets, at 5 minutes each: 25 minutes.</p>
`,
  tests: "Another Cognitive Reflection Test item: rates, not pattern-matching.",
  gradingNotes: "5 minutes. Reasoning: each machine makes one widget in 5 minutes, so 100 machines make 100 widgets in 5 minutes. Incorrect: 100 minutes.",
};

export default puzzle;
