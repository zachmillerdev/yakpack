import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "ants",
  title: "Ants on a triangle",
  category: "Probability",
  difficulty: "Easy",
  question: `<p>3 ants sit on the 3 corners of a triangle, 1 ant per corner. At the same moment, each ant picks one of the 2 edges leading away from its corner, at random with equal chance, and walks along it. All the ants walk at the same speed.</p>
<p>2 ants collide if they walk toward each other along the same edge.</p>
<p><b>What is the probability that no 2 ants collide?</b></p>
`,
  hints: [
    "How many ways can they all avoid each other?"
  ],
  answer: "1/4",
  explanation: `<p>There are <span class="math">2³ = 8</span> equally likely choices. They only avoid each other if all go clockwise or all go counterclockwise: 2 cases. <span class="math">2/8 = 1/4</span>.</p>
`,
  walkthrough: `<ol>
<li>Each of the 3 ants picks clockwise or counterclockwise. That gives <span class="math">2 × 2 × 2 = 8</span> equally likely combinations.</li>
<li>If any 2 ants walk toward each other along the same edge, they collide.</li>
<li>The only way to avoid every collision is for all 3 to go the same way round: all clockwise or all counterclockwise. That's 2 combinations.</li>
<li><span class="math">2 / 8 = 1/4</span>.</li>
</ol>
<p>Why it helps to count the good cases. Listing all the ways ants can collide is messy. Listing the ways they don't collide takes 1 line.</p>
<p>General version: with n ants on the corners of an n-sided shape, the chance of no collision is <span class="math">2 / 2ⁿ = 1 / 2ⁿ⁻¹</span>. For a square it's 1/8; for 10 ants, about 1 in 500.</p>
`,
  tests: "Counting the few good cases instead of the many bad ones.",
  gradingNotes: "1/4. Reasoning: 2^3 = 8 equally likely direction choices; only all-clockwise or all-counterclockwise avoids collisions, 2/8. INCORRECT: 1/8, 1/2.",
};

export default puzzle;
