import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "rope",
  title: "A rope around the Earth",
  category: "Math",
  difficulty: "Medium",
  question: `<p>Imagine the Earth is a perfect sphere. A rope is tied tightly around the equator, about 40,000 km long, touching the ground all the way round.</p>
<p>You add exactly 1 metre to the rope's length. Then you lift it evenly all the way round, so it forms a slightly bigger circle, the same height above the ground everywhere.</p>
<p><b>Roughly how high above the ground is the rope now?</b></p>
`,
  hints: [
    "Circumference is 2πr. What does adding 1 metre do to r?"
  ],
  answer: "About 16 cm",
  explanation: `<p><span class="math">Δr = ΔC / 2π = 1 / 6.28 ≈ 0.159 m</span>. The size of the Earth doesn't matter at all; the same is true for a rope around a basketball.</p>
`,
  walkthrough: `<p>Set it up. The rope's length is the circle's circumference: <span class="math">C = 2πr</span>, where r is the Earth's radius.</p>
<ol>
<li>Add 1 metre: the new length is <span class="math">C + 1</span>.</li>
<li>The new circle has radius <span class="math">r + h</span>, where h is the height of the gap: <span class="math">2π(r + h) = 2πr + 1</span>.</li>
<li>The <span class="math">2πr</span> cancels on both sides: <span class="math">2πh = 1</span>.</li>
<li><span class="math">h = 1 / 2π ≈ 0.159 m ≈ 16 cm</span>.</li>
</ol>
<p>That's enough for a cat to crawl under.</p>
<p>The surprise: the Earth's size doesn't matter. The radius cancelled out. Add 1 metre to a rope around a basketball and the gap is also 16 cm. Our intuition says 1 metre spread over 40,000 km must be invisible, but the extra length is shared out as height, and every metre of extra length always adds the same 16 cm.</p>
<p>A wilder follow-up. Instead of lifting the rope evenly, pull it up from a single point, like a tent pole, until it's tight. With just 1 extra metre, that point rises about 121 metres, roughly the height of a 35-storey building.</p>
`,
  tests: "Trusting the algebra over a huge-number intuition.",
  gradingNotes: "About 16 cm (1/(2π) m ≈ 0.159 m). Reasoning: 2π(r + h) = 2πr + 1, so h = 1/(2π), independent of the Earth's radius. Accept 15–17 cm with this reasoning. INCORRECT: tiny answers like a micrometre or a millimetre.",
};

export default puzzle;
