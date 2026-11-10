import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "guards",
  title: "2 doors, 2 guards",
  category: "Logic",
  difficulty: "Medium",
  question: `<p>You're in a room with 2 doors. One leads to freedom; the other leads to death. You don't know which is which.</p>
<p>2 guards stand in the room, and both know which door is which. One guard always tells the truth and the other always lies, but you don't know which guard is which.</p>
<p>You may ask exactly 1 question, to 1 guard of your choice. Then you must go through one of the doors.</p>
<p><b>What question do you ask, and how do you use the answer to pick the door to freedom?</b></p>
`,
  hints: [
    "Make your question pass through both guards, so the lie is applied exactly once."
  ],
  answer: "\"Which door would the other guard say leads to freedom?\", then take the other door",
  explanation: `<p>If you ask the truth-teller, he truthfully reports the liar's wrong answer. If you ask the liar, he lies about the truth-teller's right answer. Either way you hear the wrong door, so go through the other one.</p>
`,
  walkthrough: `<p>The question: "Which door would the other guard say leads to freedom?" Then go through the other door.</p>
<p>Check every case. Suppose freedom is behind the left door.</p>
<div class="tbl"><table>
<thead>
<tr><th>You ask</th><th>What the other guard would say</th><th>What you hear</th></tr>
</thead>
<tbody>
<tr><td>The truth-teller</td><td>The liar would say "right"</td><td>"Right" (he reports it honestly)</td></tr>
<tr><td>The liar</td><td>The truth-teller would say "left"</td><td>"Right" (he lies about it)</td></tr>
</tbody>
</table>
</div>
<p>Either way you hear "right", the wrong door. Take the left.</p>
<p>Why it works. Your question passes through both guards, so exactly 1 lie gets applied, whoever you ask. A guaranteed single lie means the answer is always wrong, and an always-wrong answer is as useful as an always-right one.</p>
<p>Another question that works: "If I asked you whether the left door leads to freedom, would you say yes?" The truth-teller answers honestly. The liar would lie about the door, then lie again about what he'd say, and the 2 lies cancel. Both give you the true answer.</p>
<p>These are called "knights and knaves" puzzles, made popular by logician Raymond Smullyan.</p>
`,
  tests: "Composing operations so an unknown cancels out.",
  gradingNotes: "Ask either guard: 'Which door would the OTHER guard say leads to freedom?' and then go through the opposite door. Any equivalent self-referential question that cancels the lie is also correct, e.g. 'If I asked you whether this door leads to freedom, would you say yes?' then follow the answer. PARTIAL: right idea of routing the question through both guards but gets the final step wrong (e.g. takes the door named). INCORRECT: questions that only identify who lies when a second question would be needed.",
};

export default puzzle;
