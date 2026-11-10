import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "lilypad",
  title: "Lily pads",
  category: "Logic",
  difficulty: "Easy",
  question: `<p>A patch of lily pads is growing on a lake. Every day, the patch doubles in size. On day 48, it covers the entire lake for the first time.</p>
<p><b>On which day did the patch cover exactly half the lake?</b></p>
`,
  hints: [
    "Work backwards from day 48."
  ],
  answer: "Day 47",
  explanation: `<p>If it doubles each day, then the day before the lake is full, it was half full: day 47.</p>
`,
  walkthrough: `<p>Work backwards from the end. If the patch doubles every day, it halves every day as you go back in time.</p>
<div class="tbl"><table>
<thead>
<tr><th>Day</th><th>48</th><th>47</th><th>46</th><th>45</th><th>44</th><th>41</th><th>24</th></tr>
</thead>
<tbody>
<tr><td>Lake covered</td><td>100%</td><td>50%</td><td>25%</td><td>12.5%</td><td>6.25%</td><td>0.78%</td><td>≈ 0.000006%</td></tr>
</tbody>
</table>
</div>
<p>The lake is half covered the day before it's full: day 47.</p>
<p>Why 24 is wrong. Halving the <i>time</i> doesn't halve the <i>amount</i> when growth is exponential. On day 24 the patch is 1/2²⁴ of the lake, about 1 in 17 million.</p>
<p>The lesson. For 41 days the lily pads cover less than 1% of the lake, and then they take over in a week. Anything that grows exponentially (debt, epidemics, compound interest) looks harmless for a long time, then suddenly isn't.</p>
`,
  tests: "Exponential growth, and working backwards.",
  gradingNotes: "Day 47. Reasoning: the patch doubles daily, so it was half the size the day before it was full. Incorrect: day 24.",
};

export default puzzle;
