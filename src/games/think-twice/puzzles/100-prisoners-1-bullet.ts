import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "bullet",
  title: "100 prisoners, 1 bullet",
  category: "Game theory",
  difficulty: "Hard",
  question: `<p>You are guarding 100 prisoners in an open field. Your only weapon is a gun with exactly 1 bullet, and you can't reload. The prisoners know this.</p>
<p>Every prisoner is perfectly rational and cares only about their own survival:</p>
<ul>
<li>If running away gives a prisoner any chance of surviving, however small, they will run.</li>
<li>If a prisoner is certain they would be shot, they stay put.</li>
<li>Any number of prisoners can run at the same moment, and they all trust that you'll do exactly what you announce.</li>
</ul>
<p>Before anything happens, you make 1 announcement to all of them. <b>What do you announce so that nobody tries to escape, and why does it work?</b></p>
`,
  hints: [
    "A threat only works if it lands on 1 specific person with certainty.",
    "Think about who would be shot if everyone ran at once. Then work up from there."
  ],
  answer: "Number them 1–100 and shoot the lowest-numbered prisoner who runs",
  explanation: `<p>Give everyone a number and promise to shoot the lowest-numbered runner. Prisoner #1 knows that if he runs, he is always the lowest-numbered runner, so he is certain to die and stays put.</p>
<p>Everyone knows #1 stays, so #2 is now in exactly the same position, and stays. The argument repeats all the way to #100. "Shoot the first to run" fails because they can all run at the same instant, and a random shot leaves each runner a 99% chance.</p>
`,
  walkthrough: `<p>What you need. A prisoner runs if he has <i>any</i> chance of living. So the threat has to make every single prisoner certain to die if he runs, even though you can only shoot 1 person.</p>
<p>Why the obvious threats fail.</p>
<ul>
<li>"I'll shoot the first one who runs." If all 100 run at the same moment, there is no first. Each runner then has a 99/100 chance of living, so they all run.</li>
<li>"I'll shoot someone at random." Same problem: every runner has a good chance of living.</li>
<li>A warning shot uses up your only bullet.</li>
</ul>
<p>The fix: put the prisoners in a fixed order. Number them 1 to 100 (height or alphabetical order would also work). Announce: "If anyone runs, I will shoot the lowest-numbered prisoner among those who ran." Now any group of runners always has exactly 1 person who will be shot, and everyone knows who that is.</p>
<p>Why nobody runs (step by step).</p>
<ol>
<li>Prisoner #1. Whoever else runs with him, he is always the lowest number among the runners. Running means certain death, so he stays.</li>
<li>Prisoner #2. He knows #1 will never run. So in any group he runs with, he is the lowest number. Certain death, so he stays.</li>
<li>Prisoner #3. He knows #1 and #2 will stay, so he would be the lowest-numbered runner. He stays.</li>
<li>The same argument works all the way up: prisoner #k knows #1 to #k−1 stay, so he would be the one shot. Prisoner #100 stays too.</li>
</ol>
<p>The neat part. You never fire the gun. 1 bullet controls 100 people because the threat always points at exactly 1 known person. This relies on every prisoner being rational and knowing the others are rational too.</p>
`,
  tests: "Backward induction, and making a threat credible by tying it to 1 identifiable person.",
  gradingNotes: "Give the prisoners a fixed order (number them 1–100) and announce you will shoot the lowest-numbered (or highest-ranked: any fixed order works) prisoner who runs. Prisoner #1 would be certain to die, so he stays; then #2 is in the same position, and by induction nobody runs. INCORRECT: 'shoot the first one who runs' (they can all run at once), warning shots, random shots. PARTIAL: realises one specific person must be certain to die but gives no complete ordering scheme, or gives the ordering scheme with clearly broken reasoning.",
};

export default puzzle;
