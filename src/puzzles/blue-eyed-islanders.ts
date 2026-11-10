import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "blueeyes",
  title: "Blue-eyed islanders",
  category: "Logic",
  difficulty: "Hard",
  question: `<p>An island has 100 people with blue eyes and 100 people with brown eyes. The rules of the island:</p>
<ul>
<li>Everyone can see everyone else's eye colour, but there are no mirrors or reflections, so nobody knows their own eye colour.</li>
<li>Nobody ever talks about eye colour.</li>
<li>Anyone who becomes certain that their own eyes are blue must leave the island at midnight that night.</li>
<li>Everyone is a perfect logician, and everyone knows that everyone else is too.</li>
</ul>
<p>One day a visitor addresses the whole island at once: "I can see at least 1 person with blue eyes." Everyone hears this, and everyone knows that everyone heard it.</p>
<p><b>What happens, and on which night? Explain why the visitor's statement makes a difference, given that everyone could already see people with blue eyes.</b></p>
`,
  hints: [
    "Solve it for 1 blue-eyed person, then 2, then 3.",
    "Everyone already knew there was a blue-eyed person. What they didn't have was common knowledge."
  ],
  answer: "All 100 leave on the 100th night",
  explanation: `<p>With 1 blue-eyed person, they see no one else with blue eyes, so they leave the first night. With 2, each sees 1 other; when that person doesn't leave on night 1, each realises they must be blue-eyed too, and both leave on night 2.</p>
<p>By induction, 100 blue-eyed people all leave together on night 100. The announcement added common knowledge: everyone knows that everyone knows, and so on.</p>
`,
  walkthrough: `<p>Start with small cases.</p>
<ol>
<li>1 blue-eyed person. She looks around and sees no blue eyes. The visitor said someone has blue eyes, so it must be her. She leaves on night 1.</li>
<li>2 blue-eyed people (A and B). A sees B. A thinks: "If my eyes aren't blue, B sees no blue eyes and will leave tonight." When B doesn't leave on night 1, A realises B must see someone with blue eyes, and that has to be A. B reasons the same way. Both leave on night 2.</li>
<li>3 blue-eyed people. Each sees 2. Each thinks: "If I'm not blue, those 2 will leave on night 2." When they don't, each realises they're the third. All 3 leave on night 3.</li>
<li>In general: with n blue-eyed people, all n leave together on night n. So with 100, all 100 leave on night 100.</li>
</ol>
<p>The confusing part: what did the visitor add? With 100 blue-eyed people, everybody already knew someone had blue eyes. What they didn't have was <i>common knowledge</i>: everyone knowing that everyone knows, that everyone knows that everyone knows, and so on.</p>
<p>Take the 2-person case. A knows someone has blue eyes (she can see B). But A can't be sure that B knows it, because if A's eyes are brown, B sees nobody with blue eyes. The public announcement fixes that. With 100 people, the chain of "knows that knows" is 100 levels deep, and the announcement completes it. That's what starts the countdown.</p>
<p>The brown-eyed people. Each sees 100 blue-eyed people and is waiting to see if they leave on night 100. When they do, the brown-eyed people learn that their own eyes aren't blue.</p>
<p>This puzzle was made famous online by mathematician Terence Tao.</p>
`,
  tests: "Induction and the difference between shared knowledge and common knowledge.",
  gradingNotes: "All 100 blue-eyed islanders leave together on the 100th night after the announcement (by induction from the 1-person case; the announcement creates common knowledge). PARTIAL: correct inductive idea but wrong timing, or says 'they all eventually leave' without the 100th night. INCORRECT: nothing happens, or one leaves per night.",
};

export default puzzle;
