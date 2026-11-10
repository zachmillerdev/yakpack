import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "hh",
  title: "Waiting for 2 heads",
  category: "Probability",
  difficulty: "Hard",
  question: `<p>You flip a fair coin over and over and stop as soon as you get 2 heads in a row (a head immediately followed by another head).</p>
<p><b>On average, how many flips will it take in total, counting the 2 final heads?</b></p>
`,
  hints: [
    "Let E be the expected flips from scratch. What happens after a tail? After a head?"
  ],
  answer: "6 flips",
  explanation: `<p>From scratch, a tail (½) sends you back to the start; a head (½) puts you 1 step away. From there, a head (½) finishes; a tail (½) sends you back.</p>
<p>Solving <span class="math">E = 1 + ½E + ½(1 + ½E)</span> gives <span class="math">E = 6</span>. Waiting for heads-then-tails takes only 4, because a failed attempt doesn't reset you.</p>
`,
  walkthrough: `<p>Set up states. At any moment you're in one of 2 states:</p>
<ul>
<li>Start: no progress (you just began, or last flipped tails).</li>
<li>After H: your last flip was heads.</li>
</ul>
<p>Let <span class="math">E</span> be the expected number of flips still needed from Start, and <span class="math">F</span> from After H.</p>
<ol>
<li>From Start, you flip once. Heads (½) moves you to After H; tails (½) leaves you at Start: <span class="math">E = 1 + ½F + ½E</span>.</li>
<li>From After H, you flip once. Heads (½) finishes; tails (½) sends you back to Start: <span class="math">F = 1 + ½ × 0 + ½E</span>.</li>
<li>The first equation simplifies to <span class="math">E = 2 + F</span>.</li>
<li>Substitute the second: <span class="math">E = 2 + 1 + ½E</span>, so <span class="math">½E = 3</span> and <span class="math">E = 6</span>.</li>
</ol>
<p>Compare: heads then tails (HT) takes only 4. Once you have an H, extra heads don't hurt; you're still waiting for a T. That's 2 flips on average to get the first H, then 2 more to get a T. With HH, a tail after your H throws away your progress.</p>
<p>General result: waiting for n heads in a row takes <span class="math">2ⁿ⁺¹ − 2</span> flips on average: 2 for 1 head, 6 for 2, 14 for 3, 30 for 4.</p>
`,
  tests: "Setting up a recursive expectation: a quant staple.",
  gradingNotes: "6 flips. Reasoning: a state-based expectation, e.g. E = 1 + ½E + ½(1 + ½E) giving E = 6, or another valid derivation. PARTIAL: 6 with a hand-wavy or flawed argument, or a correct setup with an algebra slip. INCORRECT: 4 or 3.",
};

export default puzzle;
