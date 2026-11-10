import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "handshakes",
  title: "Handshakes",
  category: "Math",
  difficulty: "Easy",
  question: `<p>10 people are at a party. Every person shakes hands with every other person exactly once. A handshake between 2 people counts as 1 handshake.</p>
<p><b>How many handshakes take place in total?</b></p>
`,
  hints: [
    "Each handshake involves 2 people. Don't count it twice."
  ],
  answer: "45",
  explanation: `<p>Each person shakes 9 hands: <span class="math">10 × 9 = 90</span>, but each handshake was counted twice, so 45. That's <span class="math">C(10, 2)</span>.</p>
`,
  walkthrough: `<p>Method 1: count, then fix the double count. Each of the 10 people shakes hands with the 9 others: <span class="math">10 × 9 = 90</span>. But a handshake between Ann and Bob gets counted once for Ann and once for Bob. Divide by 2: 45.</p>
<p>Method 2: add them up one by one. Person 1 shakes 9 hands. Person 2 has already shaken with person 1, so 8 new ones. Person 3 has 7 new ones, and so on: <span class="math">9 + 8 + 7 + … + 1 = 45</span>.</p>
<p>Method 3: combinations. A handshake is just a choice of 2 people out of 10: <span class="math">C(10, 2) = 10 × 9 / 2 = 45</span>.</p>
<p>General formula: with n people, <span class="math">n(n − 1) / 2</span> handshakes. It grows fast: 100 people make 4,950 handshakes. That's why the number of possible connections in a network or team grows much faster than its size.</p>
`,
  tests: "Combinations and avoiding double-counting.",
  gradingNotes: "45. Reasoning: 10 × 9 / 2 (each handshake counted twice), or 9 + 8 + … + 1, or C(10,2). INCORRECT: 90 or 100.",
};

export default puzzle;
