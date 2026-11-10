import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "monty",
  title: "Monty Hall",
  category: "Probability",
  difficulty: "Easy",
  question: `<p>You're on a game show, facing 3 closed doors. Behind one is a car; behind each of the other 2 is a goat. You want the car.</p>
<p>You pick door 1, but it stays closed for now. The host knows where the car is, and he always follows the same rule: he opens one of the 2 doors you didn't pick, and it's always one with a goat behind it (if both have goats, he picks either).</p>
<p>This time he opens door 3 and shows you a goat. He then lets you either stay with door 1 or switch to door 2.</p>
<p><b>Should you stay, switch, or does it not matter? What is your chance of winning the car each way?</b></p>
`,
  hints: [
    "What was the chance your first pick was right?",
    "The host's choice is not random. He never shows the car."
  ],
  answer: "Switch (2/3 vs 1/3)",
  explanation: `<p>Your first pick is right 1/3 of the time. In the other 2/3 of cases the car is behind one of the 2 doors you didn't pick, and the host is forced to reveal the other one. Switching wins exactly when your first pick was wrong: 2/3.</p>
`,
  walkthrough: `<p>List every possibility. You pick door 1. The car is equally likely to be behind any door.</p>
<div class="tbl"><table>
<thead>
<tr><th>Car is behind</th><th>Chance</th><th>Host opens</th><th>If you stay</th><th>If you switch</th></tr>
</thead>
<tbody>
<tr><td>Door 1</td><td>1/3</td><td>Door 2 or 3</td><td>Win</td><td>Lose</td></tr>
<tr><td>Door 2</td><td>1/3</td><td>Door 3 (forced)</td><td>Lose</td><td>Win</td></tr>
<tr><td>Door 3</td><td>1/3</td><td>Door 2 (forced)</td><td>Lose</td><td>Win</td></tr>
</tbody>
</table>
</div>
<p>Staying wins in 1 of 3 cases. Switching wins in 2 of 3.</p>
<p>Another way to see it. Your first pick was right 1/3 of the time, and nothing the host does changes that. The other 2/3 sits on the 2 doors you didn't pick. When the host opens one of them, he's not removing any chance from that pair; he's showing you which of the 2 to take.</p>
<p>The 100-door version. Pick 1 door out of 100. The host, who knows where the car is, opens 98 goat doors and leaves 1 other door shut. Would you stick with your 1-in-100 guess? Switching wins 99% of the time.</p>
<p>The detail that matters. It only works because the host knows where the car is and always shows a goat. If he opened a door at random and it just happened to show a goat, the 2 remaining doors really would be 50/50.</p>
`,
  tests: "Conditioning on information that isn't random.",
  gradingNotes: "Switch. Switching wins 2/3 of the time; staying wins 1/3, because the first pick is right only 1/3 of the time and the host always reveals a goat. PARTIAL: says switch but with a wrong probability or no reason, or the right numbers with muddled reasoning. INCORRECT: stay, or 'it's 50/50'.",
};

export default puzzle;
