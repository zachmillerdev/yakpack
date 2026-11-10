import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "boygirl",
  title: "The boy or girl paradox",
  category: "Probability",
  difficulty: "Medium",
  question: `<p>A family has exactly 2 children.</p>
<p>The only thing you know about the children is that at least 1 of them is a boy.</p>
<p><b>What is the probability that both children are boys?</b></p>
`,
  hints: [
    "List the equally likely birth orders.",
    "Cross out the ones with no boy."
  ],
  answer: "1/3",
  explanation: `<p>The equally likely families are BB, BG, GB, GG. "At least 1 boy" rules out GG, leaving 3 cases, only 1 of which is BB. So 1/3.</p>
<p>If instead you'd been told "the older child is a boy", the answer would be 1/2. The way you learn the fact matters.</p>
`,
  walkthrough: `<p>List the families. With 2 children, there are 4 equally likely birth orders (older child first):</p>
<div class="tbl"><table>
<thead>
<tr><th>Older</th><th>Younger</th><th>Chance</th><th>At least 1 boy?</th></tr>
</thead>
<tbody>
<tr><td>Boy</td><td>Boy</td><td>1/4</td><td>Yes</td></tr>
<tr><td>Boy</td><td>Girl</td><td>1/4</td><td>Yes</td></tr>
<tr><td>Girl</td><td>Boy</td><td>1/4</td><td>Yes</td></tr>
<tr><td>Girl</td><td>Girl</td><td>1/4</td><td>No</td></tr>
</tbody>
</table>
</div>
<ol>
<li>You're told at least 1 is a boy, so cross out Girl–Girl.</li>
<li>3 equally likely families remain. Only 1 is Boy–Boy.</li>
<li>So the answer is <span class="math">(1/4) / (3/4) = 1/3</span>.</li>
</ol>
<p>Why 1/2 is tempting. It assumes you know <i>which</i> child is the boy, so only the other child is uncertain. "At least 1 is a boy" doesn't tell you which one.</p>
<p>How the wording changes the answer.</p>
<ul>
<li>"The older child is a boy": only Boy–Boy and Boy–Girl remain, so 1/2.</li>
<li>"You meet one of the children at random and it's a boy": also 1/2, because a family with 2 boys is twice as likely to show you a boy.</li>
<li>"At least 1 is a boy born on a Tuesday": 13/27, which is close to 1/2. Extra detail makes it more likely you're pointing at one particular child.</li>
</ul>
`,
  tests: "Defining the sample space carefully.",
  gradingNotes: "1/3. The equally likely families are BB, BG, GB, GG; 'at least one boy' removes GG, leaving three cases with one BB. An answer of 1/2 is incorrect.",
};

export default puzzle;
