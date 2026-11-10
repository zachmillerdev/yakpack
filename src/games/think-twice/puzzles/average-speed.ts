import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "speed",
  title: "Average speed",
  category: "Math",
  difficulty: "Easy",
  question: `<p>You drive from home to a nearby city at a constant 60 mph. Then you drive straight back home, along the same road, at a constant 30 mph.</p>
<p><b>What is your average speed for the whole round trip?</b></p>
`,
  hints: [
    "Pick a distance, say 60 miles each way, and add up the time."
  ],
  answer: "40 mph",
  explanation: `<p>For 60 miles each way: 1 hour out, 2 hours back. 120 miles in 3 hours is 40 mph. You spend more time at the slow speed, so it weighs more (the harmonic mean).</p>
`,
  walkthrough: `<p>Pick a distance to make it concrete: 60 miles each way.</p>
<ol>
<li>There, at 60 mph: 60 miles takes 1 hour.</li>
<li>Back, at 30 mph: 60 miles takes 2 hours.</li>
<li>Total: 120 miles in 3 hours.</li>
<li>Average speed: <span class="math">120 / 3 = 40 mph</span>.</li>
</ol>
<p>Why 45 is wrong. Averaging 60 and 30 treats both speeds as equally important. But you spend twice as long driving at 30 mph, so the slow speed counts for more.</p>
<p>Formula for the same distance at 2 speeds: <span class="math">2ab / (a + b) = 2 × 60 × 30 / 90 = 40</span>. This is called the harmonic mean.</p>
<p>A famous follow-up. You drive the first leg at 30 mph. How fast do you need to drive back to average 60 mph for the round trip? You can't. To average 60 over 120 miles you'd need to finish in 2 hours total, but the first leg alone already took 2 hours.</p>
`,
  tests: "Averaging rates over time, not over legs.",
  gradingNotes: "40 mph. Reasoning: total distance over total time, e.g. 60 miles out takes 1 hour, 60 back takes 2 hours, 120 miles / 3 hours = 40; or the harmonic mean 2ab/(a+b). INCORRECT: 45 (simple average).",
};

export default puzzle;
