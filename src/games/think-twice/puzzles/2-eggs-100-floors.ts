import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "eggs",
  title: "2 eggs, 100 floors",
  category: "Math",
  difficulty: "Hard",
  question: `<p>You're in a 100-floor building with 2 identical eggs. Somewhere in the building is a critical floor: an egg dropped from that floor or any floor above it breaks. An egg dropped from any floor below it lands undamaged and can be used again. (Eggs might break even from floor 1, or might survive even from floor 100.)</p>
<p>A broken egg can't be used again. You want to find the critical floor for certain.</p>
<p><b>What is the smallest number of drops that guarantees you find it, even in the worst case? Describe your dropping plan.</b></p>
`,
  hints: [
    "Once the first egg breaks, the second egg must go one floor at a time.",
    "Make each step of the first egg 1 floor shorter than the last, so the worst case stays constant."
  ],
  answer: "14 drops",
  explanation: `<p>Drop the first egg from floor 14, then 27, 39, 50, 60, 69, 77, 84, 90, 95, 99, 100. Each jump is 1 floor smaller, because each drop already used costs you 1. If the first egg breaks, test the gap one floor at a time with the second.</p>
<p>You need the smallest <span class="math">n</span> with <span class="math">n(n+1)/2 ≥ 100</span>, which is 14. The simple "every 10 floors" plan needs 19 in the worst case.</p>
`,
  walkthrough: `<p>Start with the limits.</p>
<ul>
<li>With 1 egg you must go floor by floor from 1 upward, because if it breaks you have nothing left. Worst case: 100 drops.</li>
<li>With 2 eggs, the first egg can take big jumps to narrow down the range, then the second egg checks that range one floor at a time.</li>
</ul>
<p>The obvious plan: jumps of 10. Drop at 10, 20, 30 … 100. If the egg breaks at 100, you've used 10 drops, then need floors 91 to 99 one by one: 9 more. Worst case: 19. The problem is that late breaks cost much more than early ones.</p>
<p>The better plan: shrinking jumps. Every drop of the first egg uses up one of your drops, so each jump should be 1 floor shorter than the last. That keeps the worst case the same no matter where it breaks.</p>
<ol>
<li>Say your worst case is n drops. The first drop should be at floor n: if it breaks, floors 1 to n−1 take n−1 more drops, for n total.</li>
<li>The second drop goes n−1 floors higher, the third n−2 higher, and so on.</li>
<li>Together these cover <span class="math">n + (n−1) + … + 1 = n(n+1)/2</span> floors.</li>
<li>You need <span class="math">n(n+1)/2 ≥ 100</span>. For n = 13 that's 91 (not enough). For n = 14 it's 105 (enough).</li>
</ol>
<p>The drop floors: 14, 27, 39, 50, 60, 69, 77, 84, 90, 95, 99, 100.</p>
<p>Check a worst case. If the egg breaks at floor 27, you've used 2 drops. Floors 15 to 26 are 12 more drops: 14 in total. If it breaks at 14, floors 1 to 13 take 13 more: also 14.</p>
<p>Why this is a good interview question. It rewards balancing the worst case across every branch instead of making each step look neat.</p>
`,
  tests: "Balancing worst-case cost across branches. A classic Google/quant question.",
  gradingNotes: "14 drops. Method: drop the first egg at floors with decreasing gaps, 14, 27, 39, 50, …, so that if it breaks the second egg checks the floors in between one by one and the worst case is always 14; n(n+1)/2 ≥ 100 gives n = 14. PARTIAL: the right idea of decreasing gaps but a wrong number, or 14 without a clear method. INCORRECT: 10 or 19 (fixed jumps of 10), 50, binary search.",
};

export default puzzle;
