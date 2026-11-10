import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "linda",
  title: "The Linda problem",
  category: "Logic",
  difficulty: "Easy",
  question: `<p>Linda is 31 years old, single, outspoken and very bright. She majored in philosophy. As a student, she was deeply concerned with discrimination and social justice, and took part in anti-nuclear protests.</p>
<p><b>Which of these 2 statements is more probable?</b></p>
<ol>
<li>Linda is a bank teller.</li>
<li>Linda is a bank teller and is active in the feminist movement.</li>
</ol>
`,
  hints: [
    "Is a subset ever bigger than the set containing it?"
  ],
  answer: "Linda is a bank teller",
  explanation: `<p>Every feminist bank teller is a bank teller, so "bank teller and feminist" can never be more likely than "bank teller" alone. The story makes the combination feel more representative, which is the conjunction fallacy.</p>
`,
  walkthrough: `<p>One option is inside the other. Every person who is "a bank teller and a feminist" is also "a bank teller". So the second group can never be bigger than the first. For any 2 events, <span class="math">P(A and B) ≤ P(A)</span>.</p>
<p>With numbers. Suppose 5 out of 100 people like Linda are bank tellers, and 4 of those 5 are feminists. Then:</p>
<ul>
<li>Bank teller: 5 out of 100.</li>
<li>Bank teller and feminist: 4 out of 100.</li>
</ul>
<p>Even if almost every bank teller like Linda were a feminist, the combined option could only tie, never win.</p>
<p>Why most people pick the wrong one. The description makes "feminist bank teller" sound much more like Linda. We judge by how well a story fits instead of by probability. Psychologists Amos Tversky and Daniel Kahneman called this the conjunction fallacy; in their 1983 study, about 85% of people chose the combined option.</p>
<p>A way to avoid it: think in counts ("out of 100 people like Linda, how many…") rather than in stories. People make this mistake far less often when the question is asked that way.</p>
`,
  tests: "From Tversky and Kahneman. Plausibility isn't probability.",
  gradingNotes: "Linda is a bank teller (the single statement) is more probable. 'Bank teller and feminist' is a subset of 'bank teller', so it can never be more likely: P(A and B) ≤ P(A). This is the conjunction fallacy. INCORRECT: the feminist bank teller option, or 'equally likely'.",
};

export default puzzle;
