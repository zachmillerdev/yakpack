import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "simpson",
  title: "Simpson's paradox",
  category: "Probability",
  difficulty: "Medium",
  question: `<p>A hospital compares 2 treatments for kidney stones. Over the same period, 350 patients got Treatment A and 350 got Treatment B. Doctors chose the treatment for each patient; it wasn't random. A treatment counts as a success if the stone was cleared.</p>
<div class="tbl"><table><thead>
<tr><th></th><th>Treatment A</th><th>Treatment B</th></tr>
</thead>
<tbody>
<tr><td>Small stones</td><td>81 of 87 succeeded (93%)</td><td>234 of 270 succeeded (87%)</td></tr>
<tr><td>Large stones</td><td>192 of 263 succeeded (73%)</td><td>55 of 80 succeeded (69%)</td></tr>
<tr><td>All patients</td><td>273 of 350 succeeded (78%)</td><td>289 of 350 succeeded (83%)</td></tr>
</tbody>
</table>
</div>
<p>Treatment A has the higher success rate for small stones and for large stones, yet Treatment B has the higher success rate overall.</p>
<p><b>How can both of these be true at once? And if a new patient arrives with a kidney stone, which treatment would you recommend, and why?</b></p>
`,
  hints: [
    "Look at which kinds of patients each treatment was given to.",
    "Large stones are harder to treat. Which treatment got most of the large-stone patients?"
  ],
  answer: "Treatment A",
  explanation: `<p>Recommend Treatment A. It does better for small stones (93% vs 87%) and for large stones (73% vs 69%), so whatever stone a patient has, A is the better bet.</p>
<p>B only looks better overall because the 2 treatments were given to very different patients. Most of A's patients had large stones, which are hard to treat (263 of 350). Most of B's had small stones, which are easy (270 of 350). B's overall rate is mostly an average over easy cases, and A's is mostly an average over hard ones. Stone size is a confounder: it affects both which treatment a patient gets and how likely the treatment is to work.</p>
`,
  walkthrough: `<p>Step 1: notice who got which treatment.</p>
<div class="tbl"><table>
<thead>
<tr><th></th><th>Treatment A patients</th><th>Treatment B patients</th></tr>
</thead>
<tbody>
<tr><td>Small stones (easy)</td><td>87 (25%)</td><td>270 (77%)</td></tr>
<tr><td>Large stones (hard)</td><td>263 (75%)</td><td>80 (23%)</td></tr>
</tbody>
</table>
</div>
<p>Doctors mostly used A on the hard cases and B on the easy ones. The overall rates aren't comparing like with like.</p>
<p>Step 2: see why the overall rate flips. Each treatment's overall success rate is an average of its small-stone and large-stone rates, weighted by how many patients of each kind it got.</p>
<ul>
<li>A: 25% of its patients at 93%, and 75% at 73%. Weighted mostly toward the hard cases, so it comes out at 78%.</li>
<li>B: 77% of its patients at 87%, and 23% at 69%. Weighted mostly toward the easy cases, so it comes out at 83%.</li>
</ul>
<p>B's good total comes from its easy caseload, not from being the better treatment.</p>
<p>Step 3: make a fair comparison. Give both treatments the same mix of patients, say half small stones and half large:</p>
<ul>
<li>A: (93% + 73%) / 2 ≈ 83%</li>
<li>B: (87% + 69%) / 2 ≈ 78%</li>
</ul>
<p>With equal mixes, A wins, as it does within each group.</p>
<p>Step 4: name the cause. Stone size is a confounder. It influences which treatment a doctor picks (A was used for the hard cases) and it influences whether treatment succeeds (large stones are harder). Whenever something affects both the choice and the outcome, the overall totals can mislead you.</p>
<p>Is the breakdown always the right answer? No. Here it is, because stone size exists before the treatment and helps decide it. But if the variable you split by is caused by the treatment itself (for example, splitting patients by their blood pressure after taking a drug that lowers blood pressure), splitting can hide the treatment's real effect, and the overall number is the one to trust. You have to think about what causes what; the numbers alone can't tell you.</p>
<p>These figures come from a real 1986 study (Charig and colleagues, BMJ) that compared open surgery (A) with a less invasive keyhole procedure (B).</p>
<p>Other famous examples:</p>
<ul>
<li>UC Berkeley admissions, 1973: men were admitted at a higher rate overall, but within most departments women did as well or better. Women had applied more often to the most competitive departments.</li>
<li>Baseball, 1995 and 1996: David Justice had a higher batting average than Derek Jeter in each year, but Jeter's average was higher over the 2 years combined.</li>
</ul>
`,
  tests: "Spotting a confounding variable, and knowing that an overall average can reverse the pattern inside every group.",
  gradingNotes: "Recommend Treatment A. A has a higher success rate for both small stones (93% vs 87%) and large stones (73% vs 69%). B looks better overall (83% vs 78%) only because the patient mix differs: B was mostly given to easy small-stone cases (270 of its 350 patients), while A was mostly given to hard large-stone cases (263 of its 350). Stone size is a confounder that affects both which treatment is chosen and the success rate; the overall rate is a weighted average with very different weights. CORRECT needs A plus an explanation that the two treatments got a different mix of easy and hard cases (in any wording). PARTIAL: picks A but the explanation is vague (e.g. 'look at the breakdown') without saying A got the harder cases, or explains the mechanism correctly but still recommends B. INCORRECT: recommends B because of the totals, or claims the numbers must be wrong.",
};

export default puzzle;
