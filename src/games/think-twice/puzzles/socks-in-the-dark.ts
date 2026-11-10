import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "socks",
  title: "Socks in the dark",
  category: "Logic",
  difficulty: "Medium",
  question: `<p>A drawer contains 28 loose socks, all mixed together: 12 black, 8 white, 5 green and 3 red. Socks of the same colour are identical, and any 2 socks of the same colour make a pair. The room is pitch dark, so you can't see the colour of anything you take out, and you can't put socks back.</p>
<ol>
<li><b>What is the smallest number of socks you must take out to be certain of having at least 1 matching pair, of any colour?</b></li>
<li><b>What is the smallest number of socks you must take out to be certain of having a pair of red socks?</b></li>
</ol>
`,
  hints: [
    "Imagine the worst possible luck on every draw.",
    "For a red pair, what is the largest number of socks you could pull out and still not have 2 reds?"
  ],
  answer: "(a) 5 socks  (b) 27 socks",
  explanation: `<p>(a) 5 socks. There are 4 colours, so the worst luck is 1 sock of each colour. The 5th sock has to match one of them.</p>
<p>(b) 27 socks. The worst luck is pulling every non-red sock first: 12 + 8 + 5 = 25. After that, the next 2 socks must both be red: 25 + 2 = 27.</p>
`,
  walkthrough: `<p>Both parts work the same way: imagine the worst possible luck, then add the 1 sock that guarantees success.</p>
<p>(a) Any matching pair</p>
<ol>
<li>There are 4 colours: black, white, green and red.</li>
<li>The worst luck is that your first 4 socks are all different colours: 1 black, 1 white, 1 green, 1 red. Still no pair.</li>
<li>The 5th sock has to be one of those 4 colours, so it matches one you already have.</li>
</ol>
<p>Answer: 5 socks. This is the pigeonhole principle: with k colours, k + 1 socks always contain a pair. The quantities don't matter here, as long as every colour has at least 2 socks.</p>
<p>(b) A pair of red socks</p>
<ol>
<li>Now only red counts, and red is the rarest colour, so bad luck can last a long time.</li>
<li>The worst luck is pulling every non-red sock first: 12 black + 8 white + 5 green = 25 socks, and not a single red.</li>
<li>Only red socks are left. The next 2 socks are both red.</li>
</ol>
<p>Answer: 25 + 2 = 27 socks.</p>
<div class="tbl"><table>
<thead>
<tr><th>Goal</th><th>Worst case before success</th><th>Socks needed</th></tr>
</thead>
<tbody>
<tr><td>Any pair</td><td>1 of each colour (4)</td><td>5</td></tr>
<tr><td>A red pair</td><td>All 25 non-red socks</td><td>27</td></tr>
<tr><td>A black pair</td><td>All 16 non-black socks + 1 black</td><td>18</td></tr>
<tr><td>1 sock of every colour</td><td>All 25 non-red socks</td><td>26</td></tr>
</tbody>
</table>
</div>
<p>Common mistakes: answering 3 for part (a), which only works with 2 colours, and answering 28 for part (b), which is every sock in the drawer. Notice the black pair needs 1 black sock in the worst case already: once all 16 non-black socks are out, you need 2 blacks, so 16 + 2 = 18.</p>
<p>The lesson: "guarantee" questions are about the worst case, and the rarer the thing you need, the longer the worst case lasts.</p>
`,
  tests: "The pigeonhole principle and worst-case thinking, and reading exactly what each question asks.",
  gradingNotes: "Two parts. (a) 5 socks: there are 4 colours, so in the worst case the first 4 are one of each colour and the 5th must match one (pigeonhole principle). (b) 27 socks: in the worst case you draw all 12 black, 8 white and 5 green socks (25) before any red, and then need 2 reds: 25 + 2 = 27. CORRECT needs both answers with reasoning. PARTIAL: one part right with reasoning, or both right numbers with no reasoning. INCORRECT: both wrong (for example 3, 28 or 29).",
};

export default puzzle;
