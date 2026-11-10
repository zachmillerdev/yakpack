import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "pirates",
  title: "Pirate gold",
  category: "Game theory",
  difficulty: "Hard",
  question: `<p>5 pirates, ranked from most to least senior as A, B, C, D, E, have to split 100 gold coins. Coins can't be cut into pieces.</p>
<ol>
<li>The most senior pirate still alive proposes how to split the coins.</li>
<li>All living pirates vote on it, including the one who proposed it.</li>
<li>If at least half vote yes, that split happens and the game ends.</li>
<li>If not, the proposer is thrown overboard, and the next most senior pirate makes a new proposal.</li>
</ol>
<p>Every pirate is perfectly rational and cares about 3 things, in this order: (1) staying alive, (2) getting as many coins as possible, (3) seeing other pirates thrown overboard. So a pirate votes yes only if the offer is strictly better for them than what they'd get if the proposal failed.</p>
<p><b>What split should pirate A propose to keep as much gold as possible while still surviving?</b></p>
`,
  hints: [
    "Start with only D and E left.",
    "A pirate votes yes if the offer beats what they'd get in the next round, even by 1 coin."
  ],
  answer: "A 98, B 0, C 1, D 0, E 1",
  explanation: `<p>2 left: D keeps all 100 (his own vote is half). 3 left: C gives E 1 coin, since E would get nothing from D; C keeps 99. 4 left: B gives D 1 coin and keeps 99, his vote plus D's is half.</p>
<p>5 left: A needs 2 more votes. C and E get nothing under B's plan, so 1 coin each buys them. A keeps 98.</p>
`,
  walkthrough: `<p>Rules recap. A proposal passes if at least half the pirates still alive vote for it (the proposer votes too). A pirate votes yes only if the offer is strictly better than what he'd get in the next round, because he enjoys throwing pirates overboard if it costs him nothing.</p>
<p>Solve from the end.</p>
<div class="tbl"><table>
<thead>
<tr><th>Pirates left</th><th>A</th><th>B</th><th>C</th><th>D</th><th>E</th><th>Why</th></tr>
</thead>
<tbody>
<tr><td>D, E</td><td>–</td><td>–</td><td>–</td><td>100</td><td>0</td><td>D's own vote is half. He keeps everything.</td></tr>
<tr><td>C, D, E</td><td>–</td><td>–</td><td>99</td><td>0</td><td>1</td><td>C needs 1 more vote. E gets 0 if C dies, so 1 coin buys him.</td></tr>
<tr><td>B, C, D, E</td><td>–</td><td>99</td><td>0</td><td>1</td><td>0</td><td>B needs 1 more vote (2 of 4). D gets 0 if B dies, so 1 coin buys him.</td></tr>
<tr><td>All 5</td><td>98</td><td>0</td><td>1</td><td>0</td><td>1</td><td>A needs 2 more votes (3 of 5). C and E get 0 under B's plan, so 1 coin each buys them.</td></tr>
</tbody>
</table>
</div>
<p>Why not buy D instead? D would get 1 coin under B's plan, so A would have to offer him 2. C and E are cheaper.</p>
<p>The surprise. The most senior pirate, who seems the most at risk, ends up with almost everything. Each pirate only needs to beat what the others would get 1 step later. This method of solving from the last move backwards is called backward induction, and it's central to game theory.</p>
`,
  tests: "Backward induction. Popular in quant and consulting interviews.",
  gradingNotes: "A proposes: A 98, B 0, C 1, D 0, E 1 (A keeps 98 and gives one coin each to the 3rd and 5th pirates). Reasoning by backward induction: with D,E left D takes all; with C,D,E C gives E 1; with B..E B gives D 1; so C and E get nothing under B and can be bought for 1 coin each. PARTIAL: right idea of buying two votes with 1 coin each but wrong recipients or amounts, or the right split with no reasoning. INCORRECT: even splits or A takes all.",
};

export default puzzle;
