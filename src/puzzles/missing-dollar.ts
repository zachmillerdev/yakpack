import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "dollar",
  title: "The missing dollar",
  category: "Lateral",
  difficulty: "Medium",
  question: `<p>3 friends check into a hotel. The clerk says the room costs $30, so each friend pays $10.</p>
<p>Later the clerk realises the room was only $25. He gives the bellhop $5 to return to the friends. The bellhop can't split $5 3 ways, so he keeps $2 as a tip and gives each friend $1 back.</p>
<p>Now each friend has paid $9, which makes $27. The bellhop has $2. That's $27 + $2 = $29. But the friends started with $30.</p>
<p><b>Where did the missing dollar go?</b></p>
`,
  hints: [
    "The $2 is part of the $27, not extra to it."
  ],
  answer: "There is no missing dollar",
  explanation: `<p>The guests paid $27. Of that, $25 is in the till and $2 is with the bellhop. Adding the $2 to the $27 counts it twice. The correct check is <span class="math">27 + 3 returned = 30</span>.</p>
`,
  walkthrough: `<p>Follow the money. At the end:</p>
<div class="tbl"><table>
<thead>
<tr><th>Who</th><th>Has</th></tr>
</thead>
<tbody>
<tr><td>Hotel till</td><td>$25</td></tr>
<tr><td>Bellhop</td><td>$2</td></tr>
<tr><td>Guests (refund)</td><td>$3</td></tr>
<tr><td>Total</td><td>$30</td></tr>
</tbody>
</table>
</div>
<p>Every dollar is accounted for.</p>
<p>Where the riddle cheats.</p>
<ol>
<li>The guests paid $9 each, so $27 in total. That's correct.</li>
<li>That $27 went to 2 places: $25 to the hotel and $2 to the bellhop. So the bellhop's $2 is already <i>inside</i> the $27.</li>
<li>Adding the $2 to the $27 counts it twice. The result, $29, doesn't mean anything, so there's no reason it should equal $30.</li>
</ol>
<p>Sums that do make sense:</p>
<ul>
<li>What the guests paid, minus the bellhop's tip, is what the hotel got: <span class="math">27 − 2 = 25</span>.</li>
<li>What the guests paid, plus what they got back, is what they started with: <span class="math">27 + 3 = 30</span>.</li>
</ul>
<p>The lesson. Every number in the riddle is correct, but it adds 2 numbers that shouldn't be added. When an argument sounds wrong, check what each total actually represents.</p>
`,
  tests: "Catching an argument whose arithmetic is right but whose sum is meaningless.",
  gradingNotes: "There is no missing dollar: the sum is meaningless. The guests paid $27, which already includes the bellhop's $2 ($25 to the hotel + $2 to the bellhop). Adding the $2 to the $27 counts it twice. The proper check is $27 paid + $3 returned = $30 (or $25 + $2 + $3 = $30). PARTIAL: says there's no missing dollar but can't say why. INCORRECT: someone kept a dollar.",
};

export default puzzle;
