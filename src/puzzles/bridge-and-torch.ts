import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "bridge",
  title: "Bridge and torch",
  category: "Logic",
  difficulty: "Medium",
  question: `<p>4 people need to cross a narrow bridge at night. The rules:</p>
<ul>
<li>At most 2 people can be on the bridge at once.</li>
<li>They have 1 torch, and anyone crossing must carry it. So after each crossing, someone has to bring the torch back for the people still waiting.</li>
<li>When 2 people cross together, they go at the slower person's speed.</li>
</ul>
<p>Crossing alone takes them 1, 2, 5 and 10 minutes respectively.</p>
<p><b>What is the shortest total time to get all 4 across? Give the order of crossings.</b></p>
`,
  hints: [
    "The obvious plan, where the 1-minute person escorts everyone, takes 19.",
    "Send the 2 slowest across together."
  ],
  answer: "17 minutes",
  explanation: `<p>1 and 2 cross (2). 1 returns (1). 5 and 10 cross (10). 2 returns (2). 1 and 2 cross (2). Total: <span class="math">2+1+10+2+2 = 17</span>.</p>
<p>The trick is pairing the 2 slowest so their times overlap.</p>
`,
  walkthrough: `<p>The obvious plan: the fastest person escorts everyone.</p>
<ol>
<li>1 and 2 cross: 2 min.</li>
<li>1 returns: 1 min.</li>
<li>1 and 5 cross: 5 min.</li>
<li>1 returns: 1 min.</li>
<li>1 and 10 cross: 10 min.</li>
</ol>
<p>Total: 19 minutes. The problem is that 5 and 10 cross separately, so you pay for both of them.</p>
<p>The better plan: send the 2 slowest together.</p>
<ol>
<li>1 and 2 cross: 2 min.</li>
<li>1 returns with the torch: 1 min.</li>
<li>5 and 10 cross together: 10 min.</li>
<li>2 returns with the torch: 2 min.</li>
<li>1 and 2 cross: 2 min.</li>
</ol>
<p>Total: <span class="math">2 + 1 + 10 + 2 + 2 = 17</span> minutes.</p>
<p>Why it works. When 5 and 10 cross together, the 5-minute walk is hidden inside the 10-minute walk. The cost is that the 2-minute person has to cross 1 extra time, which is cheap.</p>
<p>General rule. With times sorted a ≤ b ≤ c ≤ d, pair the 2 slowest when <span class="math">2b &lt; a + c</span>. Here <span class="math">2 × 2 = 4 &lt; 1 + 5 = 6</span>, so pairing wins.</p>
`,
  tests: "Questioning the greedy solution.",
  gradingNotes: "17 minutes. Schedule: 1 and 2 cross (2), 1 returns (1), 5 and 10 cross together (10), 2 returns (2), 1 and 2 cross (2). PARTIAL: 17 with a schedule that has an error, or the key idea of sending 5 and 10 together without finishing. INCORRECT: 19 (fastest person escorts everyone).",
};

export default puzzle;
