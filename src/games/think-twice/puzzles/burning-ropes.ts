import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "ropes",
  title: "Burning ropes",
  category: "Lateral",
  difficulty: "Medium",
  question: `<p>You have 2 ropes and a lighter, and no clock.</p>
<ul>
<li>Each rope takes exactly 60 minutes to burn from one end to the other.</li>
<li>But they burn unevenly: some parts burn quickly and others slowly, so half a rope's length doesn't necessarily take 30 minutes. The 2 ropes don't burn in the same pattern.</li>
<li>You can light either end of either rope at any time.</li>
</ul>
<p><b>How can you measure exactly 45 minutes?</b></p>
`,
  hints: [
    "Lighting a rope from both ends halves its burn time, however uneven it is."
  ],
  answer: "Light A at both ends and B at one end; when A burns out, light B's other end",
  explanation: `<p>Rope A, lit at both ends, burns out in 30 minutes. At that moment rope B has 30 minutes left. Light its other end and it burns out in 15 more minutes: 45 total.</p>
<p>Cutting doesn't work, because uneven burning means a half-length piece isn't half the time.</p>
`,
  walkthrough: `<p>The key fact. A rope burns unevenly, so you can't measure time by length. But if you light a rope at both ends, the 2 flames always meet after exactly half its total time: 30 minutes. It doesn't matter where they meet.</p>
<ol>
<li>Minute 0: light rope A at both ends and rope B at one end.</li>
<li>Minute 30: rope A burns out. Rope B has been burning for 30 minutes, so it has exactly 30 minutes of burn time left (however much rope that is).</li>
<li>Immediately light rope B's other end. Its remaining 30 minutes now burn from both sides, so it finishes in 15.</li>
<li>Minute 45: rope B burns out. Done.</li>
</ol>
<p>Why cutting doesn't work. Half a rope's length might be 10 minutes of burning or 50. Only burn time is reliable, not length.</p>
<p>Other times you can measure. 1 rope gives you 30 or 60 minutes. Start a stopwatch when rope A burns out in the method above, and you've measured 15 minutes. The idea is to find something you know for certain (the total burn time) and build on that.</p>
`,
  tests: "Finding an invariant (total burn time) that holds even when the details don't.",
  gradingNotes: "Light rope A at BOTH ends and rope B at ONE end at the same time. A burns out after 30 minutes; at that moment light B's other end, and B burns out 15 minutes later: 45 minutes total. INCORRECT: anything relying on cutting ropes in half or on length (burning is uneven). PARTIAL: knows lighting both ends gives 30 minutes but can't get the extra 15.",
};

export default puzzle;
