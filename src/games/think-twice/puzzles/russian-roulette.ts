import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "roulette",
  title: "Russian roulette",
  category: "Probability",
  difficulty: "Medium",
  question: `<p>You're playing Russian roulette with a 6-chamber revolver. 2 bullets are loaded into 2 chambers next to each other; the other 4 chambers are empty. Each pull of the trigger moves the cylinder on to the next chamber in order.</p>
<p>The cylinder is spun once, so it stops at a random chamber. Your opponent points the gun at you and pulls the trigger: click, an empty chamber. You survived.</p>
<p>He's going to pull the trigger at you once more. First he gives you a choice: he can spin the cylinder again (stopping at a random chamber) or pull the trigger without spinning (firing the next chamber).</p>
<p><b>Which should you choose to give yourself the best chance of surviving, and what is that chance?</b></p>
`,
  hints: [
    "Of the 4 empty chambers, how many are followed by another empty one?"
  ],
  answer: "Don't spin (3/4 vs 2/3)",
  explanation: `<p>The bullets are together, so 3 of the 4 empty chambers are followed by another empty one. Without a spin you survive with probability 3/4. With a spin it's 4/6 = 2/3. Don't spin.</p>
`,
  walkthrough: `<p>Label the chambers. Number them 1 to 6 around the cylinder, with bullets in chambers 1 and 2. Each trigger pull moves to the next chamber.</p>
<p>Don't spin. The last shot was empty, so it came from chamber 3, 4, 5 or 6, each equally likely. The next chamber is:</p>
<div class="tbl"><table>
<thead>
<tr><th>Just fired</th><th>3</th><th>4</th><th>5</th><th>6</th></tr>
</thead>
<tbody>
<tr><td>Next chamber</td><td>4 (empty)</td><td>5 (empty)</td><td>6 (empty)</td><td>1 (bullet)</td></tr>
</tbody>
</table>
</div>
<p>You survive in 3 of 4 cases: 75%.</p>
<p>Spin. Any chamber is possible again: 4 empty out of 6, about 67%.</p>
<p>So pull without spinning.</p>
<p>Why it works. Because the bullets sit next to each other, an empty chamber is usually followed by another empty one. The empty click told you something, and spinning throws that away.</p>
<p>Contrast: with just 1 bullet, the answer flips. Without a spin you'd survive 4 times in 5 (80%), but spinning gives 5 in 6 (about 83%), so spinning is better. The answer depends on how the bullets are arranged.</p>
`,
  tests: "Using the structure you're given instead of resetting to a blank prior.",
  gradingNotes: "Do NOT spin; pull the trigger again. Without spinning, 3 of the 4 empty chambers are followed by another empty chamber, so survival is 3/4; spinning gives 4/6 = 2/3. PARTIAL: says don't spin but without correct numbers or with flawed reasoning. INCORRECT: spin, or 'no difference'.",
};

export default puzzle;
