import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "wine",
  title: "Poisoned wine",
  category: "Math",
  difficulty: "Medium",
  question: `<p>A king has 1,000 bottles of wine for a party, and an assassin has poisoned exactly one of them. The poison kills anyone who drinks even a drop, but only after some time up to 24 hours, with no symptoms before that. A bigger dose doesn't work any faster.</p>
<p>The party starts in exactly 24 hours. The king has some prisoners who can taste the wine. Each taster can sip from as many bottles as you like, but there's only time for 1 round: everyone tastes now, and after 24 hours you see who has died.</p>
<p><b>What is the smallest number of tasters needed to find the poisoned bottle for certain, and how?</b></p>
`,
  hints: [
    "Each subject ends up alive or dead: 1 bit.",
    "Number the bottles in binary."
  ],
  answer: "10 tasters, using binary",
  explanation: `<p>Number the bottles 0–999 in binary (10 bits, since <span class="math">2¹⁰ = 1024</span>). Subject k sips from every bottle whose k-th bit is 1. After 24 hours, the pattern of who died spells out the poisoned bottle's number.</p>
`,
  walkthrough: `<p>The idea: each test subject either lives or dies, which works like 1 binary digit (a 0 or 1). 10 binary digits can count up to 1,024, which is enough to label all 1,000 bottles.</p>
<p>Small version first: 8 bottles, 3 subjects. Write each bottle's number in 3-digit binary, and give each digit to 1 subject.</p>
<div class="tbl"><table>
<thead>
<tr><th>Bottle</th><th>Binary</th><th>A drinks?</th><th>B drinks?</th><th>C drinks?</th></tr>
</thead>
<tbody>
<tr><td>0</td><td>000</td><td></td><td></td><td></td></tr>
<tr><td>1</td><td>001</td><td></td><td></td><td>✓</td></tr>
<tr><td>2</td><td>010</td><td></td><td>✓</td><td></td></tr>
<tr><td>3</td><td>011</td><td></td><td>✓</td><td>✓</td></tr>
<tr><td>4</td><td>100</td><td>✓</td><td></td><td></td></tr>
<tr><td>5</td><td>101</td><td>✓</td><td></td><td>✓</td></tr>
<tr><td>6</td><td>110</td><td>✓</td><td>✓</td><td></td></tr>
<tr><td>7</td><td>111</td><td>✓</td><td>✓</td><td>✓</td></tr>
</tbody>
</table>
</div>
<ol>
<li>Each subject sips from every bottle that has a 1 in their column. Everyone drinks at the same time.</li>
<li>Wait 24 hours.</li>
<li>Write dead = 1 and alive = 0. Suppose A and C die and B lives: that's 101, which is bottle 5. Only bottle 5 was drunk by exactly A and C.</li>
<li>Every bottle gives a different pattern of deaths, so the pattern names 1 bottle. If nobody dies, it's bottle 0.</li>
</ol>
<p>Scaling to 1,000 bottles. Number the bottles 0 to 999. That needs 10 binary digits, so use 10 subjects. Subject 1 drinks from every bottle whose 1st digit is 1, subject 2 from every bottle whose 2nd digit is 1, and so on. Each subject drinks from about 500 bottles, which is fine since a drop is enough. After 24 hours, read the deaths as a 10-digit binary number.</p>
<p>Why 10 is the minimum. n subjects give at most <span class="math">2ⁿ</span> different outcomes. 9 subjects give 512, which is fewer than 1,000. 10 give 1,024, which is enough.</p>
<p>Why you can't do it in stages. The poison takes up to 24 hours and the party is in 24 hours, so there's only 1 round. You can't use 1 test to narrow things down and then run another. Every subject must drink at the start, and each one must carry as much information as possible. Giving each subject a single bottle would take 999 of them.</p>
`,
  tests: "Binary encoding: each test should carry as much information as possible.",
  gradingNotes: "10 test subjects. Method: number the bottles in binary (10 bits since 2^10 = 1024 ≥ 1000); subject k drinks from every bottle whose k-th bit is 1; after 24 hours, the set of subjects who died spells out the poisoned bottle's number in binary. CORRECT needs 10 and the binary scheme. PARTIAL: 10 with only a vague 'binary' mention or no scheme, or the scheme with a counting slip. INCORRECT: answers relying on multiple rounds of testing (there's only time for one), or 999/1000.",
};

export default puzzle;
