import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "balls8",
  title: "The heavy ball",
  category: "Logic",
  difficulty: "Medium",
  question: `<p>You have 8 balls that look identical. 7 of them weigh exactly the same; one is slightly heavier. You know the odd one is heavier (not lighter), but not which ball it is.</p>
<p>You have a balance scale with 2 pans. For each weighing, you put any balls you like on each pan, and the scale shows which side is heavier, or that the 2 sides balance. It doesn't show actual weights.</p>
<p><b>What is the smallest number of weighings that is guaranteed to find the heavy ball, however unlucky you are? Describe how you'd do it.</b></p>
`,
  hints: [
    "A balance scale has 3 outcomes, not 2.",
    "Try splitting into groups of 3, 3 and 2."
  ],
  answer: "2 weighings",
  explanation: `<p>Weigh 3 against 3. If one side is heavier, the ball is among those 3: weigh 1 against 1, and if they balance it's the third. If the first weighing balances, the ball is among the remaining 2: weigh them against each other.</p>
<p>Each weighing splits possibilities 3 ways, and <span class="math">3² = 9 ≥ 8</span>.</p>
`,
  walkthrough: `<p>Split the 8 balls into 3 groups: A = {1, 2, 3}, B = {4, 5, 6}, C = {7, 8}.</p>
<p>Weighing 1: A against B.</p>
<ul>
<li>A is heavier: the heavy ball is 1, 2 or 3. Weigh 1 against 2. The heavier side is the answer; if they balance, it's 3.</li>
<li>B is heavier: same thing with 4, 5 and 6.</li>
<li>They balance: the heavy ball is 7 or 8. Weigh 7 against 8; the heavier one is the answer.</li>
</ul>
<p>Every case finishes in 2 weighings.</p>
<p>Why you can't do it in 1. 1 weighing has only 3 outcomes (left heavier, right heavier, balance). You have 8 possible answers, and 3 outcomes can't tell 8 things apart.</p>
<p>Why 2 is enough. 2 weighings give <span class="math">3 × 3 = 9</span> outcomes, which covers 8 balls. The usual mistake is weighing 4 against 4: that wastes the "balance" outcome (it can never happen) and needs 3 weighings.</p>
<p>General rule: with k weighings you can find 1 heavy ball among up to <span class="math">3ᵏ</span> balls. 9 balls also take 2 weighings; 27 balls take 3.</p>
`,
  tests: "Information theory in miniature: use every outcome of each test.",
  gradingNotes: "2 weighings. Method: weigh 3 vs 3; if one side is heavier, weigh 1 vs 1 of those three (if balanced it's the third); if the first weighing balances, weigh the remaining 2 against each other. CORRECT needs a working 2-weighing method. PARTIAL: says 2 without a valid method, or argues 3^2 ≥ 8 without a scheme. INCORRECT: 3 (e.g. 4 vs 4 halving).",
};

export default puzzle;
