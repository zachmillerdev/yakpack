import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "birthday",
  title: "The birthday problem",
  category: "Probability",
  difficulty: "Medium",
  question: `<p>People walk into a room one at a time. Assume each person's birthday is equally likely to be any of the 365 days of the year (ignore February 29 and twins).</p>
<p><b>What is the smallest number of people needed for there to be a better than 50% chance that at least 2 people in the room share a birthday?</b></p>
<p>A shared birthday means the same day and month; the year doesn't matter.</p>
`,
  hints: [
    "Count pairs of people, not people.",
    "Compute the chance that everyone's birthday is different."
  ],
  answer: "23 people",
  explanation: `<p>With 23 people there are 253 pairs, and the chance all birthdays differ is <span class="math">365/365 × 364/365 × … × 343/365 ≈ 0.493</span>. So the chance of a shared birthday is about 50.7%. By 57 people it is over 99%.</p>
`,
  walkthrough: `<p>Work out the chance that nobody shares, then subtract from 1.</p>
<ol>
<li>Person 1 can have any birthday: 365/365.</li>
<li>Person 2 must avoid that day: 364/365.</li>
<li>Person 3 must avoid both: 363/365. And so on.</li>
<li>For 23 people: <span class="math">365/365 × 364/365 × … × 343/365 ≈ 0.493</span>.</li>
<li>So the chance of at least 1 shared birthday is <span class="math">1 − 0.493 ≈ 50.7%</span>. With 22 people it's 47.6%, so 23 is the first group size above 50%.</li>
</ol>
<div class="tbl"><table>
<thead>
<tr><th>People</th><th>10</th><th>20</th><th>23</th><th>30</th><th>40</th><th>50</th><th>57</th><th>70</th></tr>
</thead>
<tbody>
<tr><td>Chance of a match</td><td>11.7%</td><td>41.1%</td><td>50.7%</td><td>70.6%</td><td>89.1%</td><td>97.0%</td><td>99.0%</td><td>99.9%</td></tr>
</tbody>
</table>
</div>
<p>Why 23 is so small. Intuition thinks about you matching someone. But any pair can match. 23 people make <span class="math">23 × 22 / 2 = 253</span> pairs, and each pair has a 1-in-365 chance. A quick estimate: <span class="math">P(no match) ≈ e^(−253/365) ≈ e^(−0.69) ≈ 0.5</span>.</p>
<p>Compare: the chance that someone in a group of 23 shares <i>your</i> birthday is only about 6%. You'd need 253 other people to reach 50% for that.</p>
<p>Where it's used. The same maths explains hash collisions in computer science (a "birthday attack").</p>
`,
  tests: "Intuition counts people; probability counts pairs.",
  gradingNotes: "23 people. Reasoning: compute the chance everyone's birthday differs (365/365 × 364/365 × …), which falls below 1/2 at 23 people (≈49.3%), or argue via the 253 pairs. A bare 23 with a vague reason ('lots of pairs') is fine if the pairs idea is there.",
};

export default puzzle;
