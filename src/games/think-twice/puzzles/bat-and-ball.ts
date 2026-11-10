import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "batball",
  title: "Bat and ball",
  category: "Logic",
  difficulty: "Easy",
  question: `<p>A bat and a ball cost $1.10 in total. The bat costs $1.00 more than the ball.</p>
<p><b>How much does the ball cost?</b></p>
`,
  hints: [
    "Check the obvious answer: if the ball is 10¢, what does the bat cost?"
  ],
  answer: "5¢",
  explanation: `<p>If the ball is <span class="math">x</span>, the bat is <span class="math">x + 1.00</span>, so <span class="math">2x + 1.00 = 1.10</span> and <span class="math">x = 0.05</span>. The tempting 10¢ makes the bat $1.10 and the total $1.20.</p>
`,
  walkthrough: `<ol>
<li>Call the ball's price <span class="math">x</span>.</li>
<li>The bat costs $1.00 more: <span class="math">x + 1.00</span>.</li>
<li>Together: <span class="math">x + (x + 1.00) = 1.10</span>.</li>
<li>So <span class="math">2x = 0.10</span> and <span class="math">x = 0.05</span>. The ball is 5¢ and the bat is $1.05.</li>
<li>Check: $1.05 + $0.05 = $1.10, and $1.05 is exactly $1.00 more than $0.05.</li>
</ol>
<p>Why 10¢ jumps out. Your brain subtracts $1.00 from $1.10 and stops. That would be right if the bat cost $1.00. But it costs $1.00 <i>more than the ball</i>, so the gap between them is $1.00, and 10¢ makes the bat $1.10 and the total $1.20.</p>
<p>Shortcut: when 2 things add to T and differ by D, the smaller is <span class="math">(T − D) / 2</span>: <span class="math">(1.10 − 1.00) / 2 = 0.05</span>.</p>
<p>Background. This is the first question of Shane Frederick's Cognitive Reflection Test (2005). Many students at top universities got it wrong. It doesn't measure maths skill; it measures whether you stop to check an answer that feels obvious.</p>
`,
  tests: "From the Cognitive Reflection Test. It checks whether you verify a fast answer.",
  gradingNotes: "5 cents (ball $0.05, bat $1.05). Reasoning: x + (x + 1.00) = 1.10 so x = 0.05, or a check showing 10¢ makes the total $1.20. Incorrect: 10¢.",
};

export default puzzle;
