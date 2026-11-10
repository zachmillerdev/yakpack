import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "manhole",
  title: "Manhole covers",
  category: "Lateral",
  difficulty: "Easy",
  question: `<p>Most manhole covers are round, even though square covers would be easier to make and would line up more neatly with paving.</p>
<p><b>What's the main practical reason manhole covers are round?</b></p>
`,
  hints: [
    "Think about what could happen to a square lid if you tilt it."
  ],
  answer: "A round cover can't fall through its own hole",
  explanation: `<p>A circle has the same width in every direction, so no matter how you turn it, it can't drop through the hole. A square lid turned diagonally can fall in. (Rolling and casting are also real benefits, but safety is the classic answer.)</p>
`,
  walkthrough: `<p>The main reason: a circle can't fall through its own hole.</p>
<ol>
<li>A manhole cover sits on a small lip, so the hole is slightly smaller than the lid.</li>
<li>A circle is the same width in every direction. However you tilt or turn a round lid, it's always wider than the hole, so it can't drop in.</li>
<li>A square lid is wider across its diagonal (about 1.41 times its side) than across its side. Turn it on edge and line it up with the diagonal of the hole, and it falls straight down the shaft.</li>
</ol>
<p>Other good reasons that also earn credit:</p>
<ul>
<li>A round lid fits back on in any orientation, so workers don't have to line it up.</li>
<li>A heavy round lid can be rolled instead of carried.</li>
<li>Round shafts are easier to dig and resist pressure from the surrounding soil better.</li>
</ul>
<p>A twist: a circle isn't the only shape with constant width. A Reuleaux triangle (a triangle with bulging sides) can't fall through its own hole either, and a few cities do use them.</p>
<p>What the interviewer wants. This was a famous Microsoft interview question. There's no single magic answer; they want to see you reason from what a manhole cover has to do.</p>
`,
  tests: "The famous Microsoft question. It tests whether you reason from function.",
  gradingNotes: "Because a circle has the same width in every direction, a round cover cannot fall through its own opening, whatever its orientation; a square cover can drop through diagonally. PARTIAL: mentions only secondary reasons (easy to roll, no orientation needed to fit back on, strength of a round shaft) without the can't-fall-in point. INCORRECT: cheaper, tradition.",
};

export default puzzle;
