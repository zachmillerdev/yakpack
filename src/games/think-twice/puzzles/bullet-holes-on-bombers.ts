import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "wald",
  title: "Bullet holes on bombers",
  category: "Lateral",
  difficulty: "Medium",
  question: `<p>During World War II, the US military studied bombers that made it back from missions. They mapped every bullet hole on those planes. The holes were concentrated on the wings, tail and main body. The engines had very few holes.</p>
<p>They want to add armour to the planes, but armour is heavy, so they can only add it to some areas.</p>
<p><b>Where should the extra armour go, and why?</b></p>
`,
  hints: [
    "Which planes are missing from the data?"
  ],
  answer: "The engines",
  explanation: `<p>Statistician Abraham Wald pointed out that only surviving planes were studied. Planes hit in the engines mostly didn't come back, so few engine hits appear in the sample. Armour the places where the survivors <i>weren't</i> hit.</p>
`,
  walkthrough: `<p>The tempting answer is to armour the wings and fuselage, because that's where the bullet holes are.</p>
<p>What Abraham Wald noticed. The analysts were only looking at planes that came back. Planes that were shot down never reached the hangar.</p>
<ol>
<li>Enemy fire hits planes roughly all over.</li>
<li>Yet the returning planes had very few hits on the engines.</li>
<li>So where did the engine hits go? They were on the planes that didn't come back.</li>
<li>That means engine hits are the deadly ones. Wing and fuselage holes are the hits a plane can survive.</li>
</ol>
<p>Answer: armour the engines, the places where survivors were <i>not</i> hit.</p>
<p>Survivorship bias is the general mistake of drawing conclusions only from the cases that made it through some filter. You'll see it everywhere:</p>
<ul>
<li>"Lots of billionaires dropped out of college" ignores all the dropouts who didn't become billionaires.</li>
<li>"Old buildings were built better" ignores the badly built old buildings that have already fallen down.</li>
<li>Investment fund averages often look better than reality because failed funds drop out of the data.</li>
</ul>
<p>The question to ask: what's missing from this data, and why?</p>
`,
  tests: "Survivorship bias: always ask what the data leaves out.",
  gradingNotes: "Armour the engines (the places where returning planes had few or no holes). Planes hit there mostly didn't come back, so the sample of survivors hides those hits: survivorship bias. INCORRECT: armour the wings/fuselage where the holes were. PARTIAL: says engines but with reasoning that misses why the data is skewed.",
};

export default puzzle;
