import type { Puzzle } from "./types";

const puzzle: Puzzle = {
  id: "lockers",
  title: "100 lockers",
  category: "Math",
  difficulty: "Medium",
  question: `<p>A school hallway has 100 lockers, numbered 1 to 100, all closed. Then 100 students walk past, one after another:</p>
<ul>
<li>Student 1 opens every locker.</li>
<li>Student 2 goes to every 2nd locker (2, 4, 6 …) and toggles it: closes it if it's open, opens it if it's closed.</li>
<li>Student 3 toggles every 3rd locker (3, 6, 9 …).</li>
<li>This continues, with student n toggling every nth locker, up to student 100, who toggles only locker 100.</li>
</ul>
<p><b>After all 100 students have passed, how many lockers are open, and which ones?</b></p>
`,
  hints: [
    "A locker is toggled once for every divisor of its number.",
    "Which numbers have an odd number of divisors?"
  ],
  answer: "10 (the perfect squares)",
  explanation: `<p>Divisors come in pairs (2 × 18 = 36), except when a number is a perfect square (6 × 6). Only perfect squares have an odd number of divisors, so only they end up open: 1, 4, 9 … 100. That's 10 lockers.</p>
`,
  walkthrough: `<p>Which students touch locker n? Student d toggles every d-th locker, so student d touches locker n exactly when d divides n. Locker 12 is toggled by students 1, 2, 3, 4, 6 and 12.</p>
<p>When does a locker end open? It starts closed, so it ends open if it's toggled an odd number of times, which means it has an odd number of divisors.</p>
<p>Divisors usually come in pairs.</p>
<ul>
<li>12: 1 × 12, 2 × 6, 3 × 4. 6 divisors, even, so locker 12 ends closed.</li>
<li>16: 1 × 16, 2 × 8, 4 × 4. The pair 4 × 4 is the same number twice, so the divisors are 1, 2, 4, 8, 16. 5 divisors, odd, so locker 16 ends open.</li>
</ul>
<p>A number only has an unpaired divisor when it's a perfect square. So the open lockers are the perfect squares: 1, 4, 9, 16, 25, 36, 49, 64, 81, 100. That's 10 lockers.</p>
<p>The lesson. Simulating 100 students by hand would take ages and invite mistakes. Spotting the structure (divisors come in pairs) answers it in a minute, and works just as well for 1,000,000 lockers (1,000 stay open).</p>
`,
  tests: "Spotting structure (pairing) instead of simulating.",
  gradingNotes: "10 lockers open. Reasoning: locker n is toggled once per divisor of n; divisors come in pairs except for perfect squares, so only perfect squares (1, 4, 9 … 100) have an odd number of toggles. PARTIAL: 10 or 'perfect squares' without the divisor-pairing reason. INCORRECT: 50, 0.",
};

export default puzzle;
