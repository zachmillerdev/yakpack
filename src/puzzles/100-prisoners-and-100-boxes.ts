import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "boxes",
  title: "100 prisoners and 100 boxes",
  category: "Probability",
  difficulty: "Hard",
  question: `<p>100 prisoners are numbered 1 to 100. In a room are 100 closed boxes, labelled 1 to 100 on the outside. Inside each box is a slip with one prisoner's number. The slips were shuffled randomly, so each number is in exactly 1 box.</p>
<ul>
<li>Prisoners enter the room one at a time. Each may open up to 50 boxes, looking for the slip with their own number. Then they close every box, leaving the room exactly as they found it, and are taken away.</li>
<li>Once the first prisoner goes in, they can't communicate with each other in any way.</li>
<li>If every prisoner finds their own number, all of them are freed. If even one fails, all of them are executed.</li>
<li>They can agree on a strategy beforehand.</li>
</ul>
<p><b>What strategy should they use, and roughly what is their chance of all surviving?</b></p>
`,
  hints: [
    "Random guessing gives (½)¹⁰⁰. There's something much better.",
    "Start at the box with your own number, then open the box whose number you just found."
  ],
  answer: "Follow the chain from your own box; about 31%",
  explanation: `<p>Each prisoner opens the box with their own number, then follows the chain: open the box labelled with the number found inside, and so on. This follows the cycle containing their number, and they succeed if that cycle has length 50 or less.</p>
<p>Everyone succeeds unless the random permutation has a cycle longer than 50, which happens about 69% of the time. So they survive about <span class="math">1 − ln 2 ≈ 31%</span> of the time.</p>
`,
  walkthrough: `<p>Random guessing gives each prisoner a 1/2 chance, so all 100 succeed with probability <span class="math">(1/2)¹⁰⁰</span>, effectively zero.</p>
<p>The loop strategy.</p>
<ol>
<li>Prisoner k opens the box labelled k.</li>
<li>Inside is some number, say 37. He opens box 37 next.</li>
<li>He keeps going: each time, open the box labelled with the number just found.</li>
<li>He stops when he finds k, or after 50 boxes.</li>
</ol>
<p>Why it works. The way numbers are placed in boxes forms closed loops. For example: box 1 holds 37, box 37 holds 12, box 12 holds 1, and you're back to the start. Prisoner k begins at box k, which is in the loop that contains the number k. Following the chain, he must eventually reach the box holding k: it's the box just before he'd loop back to where he started.</p>
<p>So prisoner k succeeds exactly when his loop has 50 boxes or fewer. If every loop is 50 or shorter, everyone succeeds at once.</p>
<p>The probability. There can be at most 1 loop longer than 50 (there aren't enough boxes for 2). In a random arrangement of 100 boxes, the chance of a loop of exactly length L is 1/L. So:</p>
<p><span class="math">P(fail) = 1/51 + 1/52 + … + 1/100 ≈ 0.688</span></p>
<p><span class="math">P(everyone succeeds) ≈ 1 − 0.688 = 31.2%</span></p>
<p>As the number of prisoners grows, this tends to <span class="math">1 − ln 2 ≈ 30.7%</span>.</p>
<p>The surprising part. Each individual prisoner still has only a 50% chance. The strategy doesn't make anyone luckier on their own. What it does is tie everyone's fate together: either all of them succeed or many of them fail, so the group wins far more often.</p>
`,
  tests: "Correlating outcomes: making everyone's success depend on the same event.",
  gradingNotes: "Strategy: each prisoner first opens the box labelled with their own number, then opens the box labelled with the number they found inside, and keeps following that chain (the cycle containing their number). Everyone succeeds exactly when the random permutation has no cycle longer than 50, which has probability about 31% (1 − ln 2 ≈ 0.307). CORRECT needs the loop-following strategy and roughly 30%. PARTIAL: the loop strategy without the probability, or ~31% without the strategy. INCORRECT: random guessing, or splitting the boxes in halves.",
};

export default puzzle;
