import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "hats",
  title: "100 prisoners and hats",
  category: "Logic",
  difficulty: "Hard",
  question: `<p>100 prisoners stand in a single-file line, all facing forward. Each wears a hat that is either red or blue, chosen at random; any number of the hats could be red.</p>
<ul>
<li>Each prisoner can see the hats of everyone in front of them, but not their own hat or the hats of anyone behind them. The prisoner at the back sees all 99 other hats; the one at the front sees none.</li>
<li>Starting with the prisoner at the back and moving forward, each prisoner says 1 word out loud: "red" or "blue". Everyone in line hears every word.</li>
<li>A prisoner who names their own hat colour is freed. Anyone who gets it wrong is executed, silently, so the others don't learn whether they were right.</li>
<li>They can agree on a plan before the hats are put on, but once the line is formed they can't communicate in any other way (no tone of voice, pauses or gestures).</li>
</ul>
<p><b>How many prisoners can they guarantee to save, and what's the plan?</b></p>
`,
  hints: [
    "The person at the back can sacrifice their guess to send 1 bit of information.",
    "Parity."
  ],
  answer: "99, using a parity signal from the back",
  explanation: `<p>The last prisoner says "red" if they see an odd number of red hats, "blue" if even. They have a 50% chance. Everyone else tracks the parity of red hats from what they see and what they've heard, which tells them their own colour exactly. 99 are guaranteed.</p>
`,
  walkthrough: `<p>The plan. Before the hats go on, they agree: the prisoner at the back will say "red" if he sees an odd number of red hats ahead of him and "blue" if he sees an even number. That's a parity bit.</p>
<p>Worked example.</p>
<ol>
<li>The back prisoner (#100) sees 37 red hats: odd. He says "red". His own hat is a coin flip: 50% chance he lives.</li>
<li>Prisoner #99 now knows there's an odd number of reds among #1–#99. He counts the hats ahead of him and sees 36 reds: even. The difference must be his own hat, so he's red. He says "red" and lives.</li>
<li>Prisoner #98 knows reds among #1–#99 were odd, and just heard #99 say red. So reds among #1–#98 must be even. He counts ahead and sees 36: even. So his own hat is blue. He says "blue" and lives.</li>
<li>Everyone continues: start with the back prisoner's parity, flip it each time someone behind says "red", and compare with the reds you can see ahead. If they don't match, your hat is red.</li>
</ol>
<p>Result: 99 are guaranteed to live, and the back prisoner has a 50% chance.</p>
<p>Why not 100? The back prisoner can't see his own hat and nobody can tell him, so his guess is always a coin flip.</p>
<p>A weaker idea that people often give: pair up, and each prisoner at the back of a pair calls the colour of the hat in front. That guarantees only 50. The parity trick works because a single bit (odd or even) is enough to tell everyone their own hat. Error-checking codes in computers use the same idea.</p>
`,
  tests: "Encoding information efficiently. Parity bits are the same idea behind error-checking.",
  gradingNotes: "99 can be guaranteed. The prisoner at the back says 'red' if he sees an odd number of red hats and 'blue' if even (a parity bit); he survives only by luck. Every other prisoner combines that parity with the hats they see ahead and the colours called out behind them to deduce their own hat exactly. PARTIAL: says 99 without a working method, or describes parity but miscounts. INCORRECT: schemes that guarantee only 50 (pairing) or fewer.",
};

export default puzzle;
