// What a typed name could mean besides itself: a plural's singulars, and the names it could be a typo of. No imports,
// so the build (scripts/wildcard/build.mjs) uses the same rules, to keep English words from passing for typos.

const IRREGULAR: Record<string, string> = {
  mice: "mouse",
  geese: "goose",
  wolves: "wolf",
  oxen: "ox",
  lice: "louse",
  octopi: "octopus",
  calves: "calf",
  teeth: "tooth",
};
const ENDINGS: [string, string][] = [
  ["ies", "y"],
  ["ves", "f"],
  ["ches", "ch"],
  ["shes", "sh"],
  ["xes", "x"],
  ["ses", "s"],
  ["oes", "o"],
  ["s", ""],
];
/** What a plural could be the plural of: "wolves" → wolf, "foxes" → fox, "eagles" → eagle. */
export function singulars(name: string): string[] {
  const words = name.split(" ");
  const last = words.pop()!;
  const outs = IRREGULAR[last] ? [IRREGULAR[last]] : [];
  for (const [end, to] of ENDINGS) if (last.endsWith(end) && last.length > 3) outs.push(last.slice(0, -end.length) + to);
  return outs.map((x) => [...words, x].join(" "));
}

/** Typos allowed in a name this long: none under 5 letters, 1 under 9, 2 from there. */
export const allowedTypos = (length: number) => (length < 5 ? 0 : length < 9 ? 1 : 2);

/**
 * Whether a typo could be this name: people get the start of a word right, so each word starts with the same letter
 * ("dung beetle" isn't a typo of "sun beetle"). Run-together names ("sea horse", "seahorse") just need the first.
 */
export function sameStarts(typed: string, name: string): boolean {
  if (typed[0] !== name[0]) return false;
  const a = typed.split(" ");
  const b = name.split(" ");
  return a.length !== b.length || a.every((w, k) => w[0] === b[k][0]);
}

/** Edits between a and b (a swap of neighboring letters is one), or max + 1 once it's more than max. */
export function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      let d = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, before[j - 2] + 1);
      row[j] = d;
      best = Math.min(best, d);
    }
    if (best > max) return max + 1;
    before = prev;
    prev = row;
  }
  return prev[b.length];
}
