import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "horses",
  title: "25 horses",
  category: "Logic",
  difficulty: "Hard",
  question: `<p>You have 25 racehorses and want to find the 3 fastest, in order (fastest, second fastest, third fastest).</p>
<ul>
<li>The track fits at most 5 horses per race.</li>
<li>You have no stopwatch. A race only tells you the finishing order of the horses in it.</li>
<li>Each horse always runs at exactly the same speed, and no 2 horses are equally fast.</li>
</ul>
<p><b>What is the smallest number of races that guarantees you find the top 3? Describe how you'd run them.</b></p>
`,
  hints: [
    "Start with 5 heats, then race the 5 winners.",
    "After race 6, many horses can be ruled out. Which ones could still be 2nd or 3rd overall?"
  ],
  answer: "7 races",
  explanation: `<p>Race 5 heats (5 races). Race the 5 heat winners (race 6): its winner is the fastest overall. Call the heats A–E in the order their winners finished.</p>
<p>Only 5 horses can still be 2nd or 3rd: A2, A3, B1, B2, C1. Race them (race 7) and take the top 2. Total: 7.</p>
`,
  walkthrough: `<p>Races 1–5: the heats. Split the 25 horses into 5 groups of 5 and race each group. Label the groups A to E, and label horses by finishing place, so A1 won heat A, A2 came second, and so on.</p>
<p>Race 6: the winners. Race A1, B1, C1, D1 and E1. Rename the groups so the winner's heat is A, second is B, and so on. Now A1 is the fastest horse overall.</p>
<p>Rule horses out. To finish in the top 3, a horse can have at most 2 horses known to be faster than it.</p>
<div class="tbl"><table>
<thead>
<tr><th>Group</th><th>1st</th><th>2nd</th><th>3rd</th><th>4th</th><th>5th</th></tr>
</thead>
<tbody>
<tr><td>A</td><td>A1 (fastest)</td><td>A2 ✓</td><td>A3 ✓</td><td>out</td><td>out</td></tr>
<tr><td>B</td><td>B1 ✓</td><td>B2 ✓</td><td>out</td><td>out</td><td>out</td></tr>
<tr><td>C</td><td>C1 ✓</td><td>out</td><td>out</td><td>out</td><td>out</td></tr>
<tr><td>D</td><td>out</td><td>out</td><td>out</td><td>out</td><td>out</td></tr>
<tr><td>E</td><td>out</td><td>out</td><td>out</td><td>out</td><td>out</td></tr>
</tbody>
</table>
</div>
<ul>
<li>D1 is slower than A1, B1 and C1, so it's at best 4th. Everyone in groups D and E is out.</li>
<li>C2 is slower than C1, B1 and A1: out. B3 is slower than B2, B1 and A1: out.</li>
<li>That leaves exactly 5 horses that could be 2nd or 3rd: A2, A3, B1, B2, C1.</li>
</ul>
<p>Race 7. Race those 5. The first 2 across the line are 2nd and 3rd overall. Total: 7 races.</p>
<p>Why not 6? After race 6 you still can't tell whether A2 or B1 is second fastest. They've never raced each other.</p>
`,
  tests: "Pruning: the elimination logic matters more than the arithmetic.",
  gradingNotes: "7 races. Method: 5 heats, then a race of the 5 heat winners (its winner is fastest), then a 7th race of the only 5 horses that can still be 2nd or 3rd: the 2nd and 3rd of the fastest horse's heat, the winner and runner-up of the heat whose winner came 2nd, and the winner of the heat whose winner came 3rd. PARTIAL: 7 with incomplete or wrong elimination, or 6 with a mostly right idea. INCORRECT: 6 claiming the winners' race decides it, or 8+ without a good reason.",
};

export default puzzle;
