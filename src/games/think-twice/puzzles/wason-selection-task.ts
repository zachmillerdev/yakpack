import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "wason",
  title: "Wason selection task",
  category: "Logic",
  difficulty: "Medium",
  question: `<p>Each of 4 cards has a letter on one side and a number on the other. They lie on a table showing:</p>
<p class="cards"><span>E</span><span>K</span><span>4</span><span>7</span></p>
<p>Someone claims this rule holds for all 4 cards: "If a card has a vowel on one side, then it has an even number on the other side."</p>
<p><b>Which cards must you turn over to check whether the rule is true? Turn over only the ones you need to, and say why each card is or isn't needed.</b></p>
`,
  hints: [
    "Which card could actually break the rule?",
    "An even number with a consonant on the back doesn't break anything."
  ],
  answer: "E and 7",
  explanation: `<p>The rule fails only if a vowel sits opposite an odd number. E might have an odd number on the back, and 7 might have a vowel. K and 4 can't break the rule whatever is behind them. Most people pick E and 4.</p>
`,
  walkthrough: `<p>The rule: if a card has a vowel on one side, it has an even number on the other.</p>
<p>A rule like this is only broken by 1 combination: a vowel with an odd number. So for each card ask: could flipping it reveal that combination?</p>
<div class="tbl"><table>
<thead>
<tr><th>Card</th><th>Could it break the rule?</th><th>Flip?</th></tr>
</thead>
<tbody>
<tr><td>E</td><td>Yes, if there's an odd number on the back.</td><td>Yes</td></tr>
<tr><td>K</td><td>No. The rule says nothing about consonants.</td><td>No</td></tr>
<tr><td>4</td><td>No. The rule doesn't say even numbers need vowels. A consonant behind it is fine.</td><td>No</td></tr>
<tr><td>7</td><td>Yes, if there's a vowel on the back.</td><td>Yes</td></tr>
</tbody>
</table>
</div>
<p>Answer: E and 7.</p>
<p>Why people pick 4. It feels like checking the rule, and finding a vowel behind it would seem to confirm it. But a confirming example can't prove a rule; only a counterexample can break it. Most people look for evidence that agrees with an idea instead of evidence that could disprove it. In Peter Wason's original 1966 experiment, fewer than 10% of people got it right.</p>
<p>The same logic in a familiar setting: "If someone is drinking beer, they must be over 21." The cards are: beer, cola, 25 years old, 16 years old. Almost everyone correctly checks the beer drinker and the 16-year-old. It's the same puzzle; it just feels easier when it's about rules people follow every day.</p>
`,
  tests: "Looking for disconfirming evidence, not confirming evidence.",
  gradingNotes: "Flip exactly E and 7. E could have an odd number on the back; 7 could have a vowel. K and 4 cannot falsify the rule. INCORRECT: any answer that includes 4 or K, or that leaves out 7 or E. PARTIAL: names E and 7 but also hedges about 4.",
};

export default puzzle;
