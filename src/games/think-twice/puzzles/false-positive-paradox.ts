import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "falsepos",
  title: "The false positive paradox",
  category: "Probability",
  difficulty: "Medium",
  question: `<p>A disease affects 1 in every 1,000 people (0.1%). There's a test for it that behaves like this:</p>
<ul>
<li>If you have the disease, the test always comes back positive (no false negatives).</li>
<li>If you don't have the disease, the test still comes back positive 5% of the time (a 5% false positive rate).</li>
</ul>
<p>A person is picked at random from the population and tests positive. <b>Roughly what is the probability that they actually have the disease?</b></p>
`,
  hints: [
    "Picture 1,000 people taking the test.",
    "How many of those 1,000 test positive without having the disease?"
  ],
  answer: "About 2%",
  explanation: `<p>Out of 1,000 people, 1 has the disease and tests positive. Of the 999 healthy people, 5% also test positive: about 50 people. So about 51 people test positive and only 1 of them is sick.</p>
<p><span class="math">1 / (1 + 49.95) ≈ 1.96%</span>. The rare base rate overwhelms the test's accuracy.</p>
`,
  walkthrough: `<p>Picture 1,000 people taking the test.</p>
<div class="tbl"><table>
<thead>
<tr><th></th><th>Test positive</th><th>Test negative</th><th>Total</th></tr>
</thead>
<tbody>
<tr><td>Have the disease</td><td>1</td><td>0</td><td>1</td></tr>
<tr><td>Healthy</td><td>about 50</td><td>about 949</td><td>999</td></tr>
<tr><td>Total</td><td>about 51</td><td>about 949</td><td>1,000</td></tr>
</tbody>
</table>
</div>
<ol>
<li>1 in 1,000 people is sick: 1 person. The test never misses, so that person tests positive.</li>
<li>999 people are healthy. 5% of them still test positive: 999 × 0.05 ≈ 50 people.</li>
<li>So about 51 people test positive, and only 1 of them is sick.</li>
<li><span class="math">1 / 51 ≈ 2%</span>. (Without rounding, <span class="math">1 / 50.95 ≈ 1.96%</span>.)</li>
</ol>
<p>The same thing with Bayes' theorem. This is the 1,000-person count written as a formula:</p>
<p><span class="math">P(sick | positive) = P(positive | sick) × P(sick) / P(positive)</span><br>
<span class="math">= (1 × 0.001) / (1 × 0.001 + 0.05 × 0.999) ≈ 0.0196</span></p>
<p>Why it feels wrong. "5% false positive rate" means 5% of healthy people test positive. It's easy to flip that around into "5% of positive results are wrong". Those are very different numbers. Because healthy people outnumber sick people 999 to 1, even a small error rate among the healthy (about 50 false alarms) swamps the single real case. This mistake is called base-rate neglect.</p>
<p>What a second test does. Take the same 51 people who tested positive and give them a second, independent test:</p>
<ul>
<li>The 1 sick person tests positive again.</li>
<li>Of the 50 healthy people, 5% test positive again: about 2.5 people.</li>
<li>So about 3.5 people test positive twice, and 1 of them is sick: <span class="math">1 / 3.5 ≈ 29%</span>.</li>
</ul>
<p>A third positive test leaves the 1 sick person and about 0.125 healthy people (5% of 2.5), so the chance rises to about 89%. This is why doctors confirm a positive screening result before diagnosing.</p>
`,
  tests: "Base-rate neglect and Bayes' theorem. A common analyst and data-science screen.",
  gradingNotes: "About 2% (100/5095 ≈ 1.96%). Reasoning: of 1,000 people, 1 is sick and tests positive; about 50 of the 999 healthy people test false positive, so only about 1 in 51 positives is sick (Bayes / base rates). Accept answers between roughly 1.5% and 2.5% with this reasoning.",
};

export default puzzle;
