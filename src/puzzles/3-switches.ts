import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "switches",
  title: "3 switches",
  category: "Lateral",
  difficulty: "Easy",
  question: `<p>You're in a hallway next to 3 ordinary on/off switches. Each one controls one of 3 ordinary incandescent light bulbs inside a closed room. From the hallway you can't see into the room at all.</p>
<p>You can flip the switches however you like, for as long as you like. Then you open the door and go into the room once. After that, you can't touch the switches again.</p>
<p><b>How can you work out which switch controls which bulb?</b></p>
`,
  hints: [
    "Bulbs give off more than light."
  ],
  answer: "Use heat: on, off but warm, off and cold",
  explanation: `<p>The lit bulb belongs to switch 2. Of the 2 dark bulbs, the warm one belongs to switch 1 and the cold one to switch 3.</p>
`,
  walkthrough: `<p>The problem. A bulb is either on or off, which only gives you 2 states. With 3 switches you need 3 distinguishable states.</p>
<p>The third state is heat. A bulb that was on and has just been turned off is still warm.</p>
<ol>
<li>Turn switch 1 on and leave it for 5–10 minutes so its bulb heats up.</li>
<li>Turn switch 1 off and turn switch 2 on.</li>
<li>Go into the room.</li>
</ol>
<div class="tbl"><table>
<thead>
<tr><th>What you find</th><th>Switch</th></tr>
</thead>
<tbody>
<tr><td>Bulb on</td><td>Switch 2</td></tr>
<tr><td>Bulb off, warm</td><td>Switch 1</td></tr>
<tr><td>Bulb off, cold</td><td>Switch 3</td></tr>
</tbody>
</table>
</div>
<p>A harder version: 4 switches. Turn switches 1 and 2 on for a while, then turn 2 off and 3 on. You'll find: on and hot = 1, on and still cool = 3, off and warm = 2, off and cold = 4. Light and heat together give 4 states.</p>
<p>The lesson. When you're short of information, look for a measurement you haven't used yet.</p>
`,
  tests: "Using a second dimension of information (heat) beyond the obvious one.",
  gradingNotes: "Turn switch 1 on for several minutes, turn it off, turn switch 2 on, then enter. Lit bulb = switch 2; dark but warm bulb = switch 1; dark and cold bulb = switch 3. Uses heat as a second signal. PARTIAL: idea of using heat but scheme incomplete.",
};

export default puzzle;
