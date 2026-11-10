import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "clock",
  title: "Clock angle",
  category: "Math",
  difficulty: "Medium",
  question: `<p>An ordinary analog clock shows exactly 3:15.</p>
<p><b>What is the angle between the hour hand and the minute hand, in degrees?</b></p>
`,
  hints: [
    "The hour hand doesn't stay put on the 3."
  ],
  answer: "7.5°",
  explanation: `<p>The minute hand points at the 3 (90°). The hour hand moves 0.5° per minute, so at 3:15 it's at <span class="math">90 + 7.5 = 97.5°</span>. The gap is 7.5°.</p>
`,
  walkthrough: `<p>How fast each hand moves.</p>
<ul>
<li>Minute hand: 360° in 60 minutes = 6° per minute.</li>
<li>Hour hand: 360° in 12 hours = 30° per hour = 0.5° per minute.</li>
</ul>
<p>At 3:15 (angles measured clockwise from 12):</p>
<ol>
<li>Minute hand: <span class="math">15 × 6 = 90°</span>, pointing exactly at the 3.</li>
<li>Hour hand: it was at the 3 (90°) at 3:00, and has moved for 15 minutes since: <span class="math">90 + 15 × 0.5 = 97.5°</span>.</li>
<li>Gap: <span class="math">97.5 − 90 = 7.5°</span>.</li>
</ol>
<p>The trap is picturing both hands on the 3 and saying 0°. The hour hand is a quarter of the way from 3 to 4.</p>
<p>General formula: at H hours and M minutes, the angle is <span class="math">|30H − 5.5M|</span> (if it's over 180°, subtract it from 360°). Check: <span class="math">|90 − 82.5| = 7.5</span>.</p>
<p>Bonus fact: the hands overlap 11 times in 12 hours, about every 65.45 minutes, not every hour.</p>
`,
  tests: "Catching the hidden moving part.",
  gradingNotes: "7.5 degrees. Reasoning: the minute hand is at 90°; the hour hand has moved a quarter of the way from 3 to 4, i.e. 15 × 0.5° = 7.5° past the 3, so it's at 97.5°. INCORRECT: 0°.",
};

export default puzzle;
