// Finding words in a Dibs grid: every word you can trace through neighbouring letters (across, down or diagonally),
// each letter used at most once. Shared by the data build, the Worker and the browser. No imports: the build (Node)
// loads this file directly.

/** A letter tree of every word that counts, for fast lookups while tracing. */
export interface Trie {
  /** Child nodes by letter. */
  c: Map<string, Trie>;
  /** A word ends here. */
  w: boolean;
}

export function buildTrie(words: Iterable<string>): Trie {
  const root: Trie = { c: new Map(), w: false };
  for (const word of words) {
    let node = root;
    for (const ch of word) {
      let next = node.c.get(ch);
      if (!next) node.c.set(ch, (next = { c: new Map(), w: false }));
      node = next;
    }
    node.w = true;
  }
  return root;
}

/** The grid's letters, row by row ("TEARSOPLUM…"), as a square of side `size`. */
export function sideOf(letters: string): number {
  const size = Math.round(Math.sqrt(letters.length));
  if (size * size !== letters.length) throw new Error(`Not a square grid: ${letters.length} letters`);
  return size;
}

/** Each cell's neighbours (up to 8), by index. */
export function neighbours(size: number): number[][] {
  const out: number[][] = [];
  for (let r = 0; r < size; r++)
    for (let c = 0; c < size; c++) {
      const list: number[] = [];
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          const rr = r + dr;
          const cc = c + dc;
          if (rr >= 0 && rr < size && cc >= 0 && cc < size) list.push(rr * size + cc);
        }
      out.push(list);
    }
  return out;
}

/** Every word in the grid that's in the trie and at least `minLength` long, with one path (cell indexes) for each. */
export function solve(letters: string, trie: Trie, minLength = 3): Map<string, number[]> {
  const grid = letters.toLowerCase();
  const size = sideOf(grid);
  const near = neighbours(size);
  const found = new Map<string, number[]>();
  const used = Array.from({ length: grid.length }, () => false);
  const path: number[] = [];
  const walk = (cell: number, node: Trie, word: string) => {
    const next = node.c.get(grid[cell]);
    if (!next) return;
    used[cell] = true;
    path.push(cell);
    const w = word + grid[cell];
    if (next.w && w.length >= minLength && !found.has(w)) found.set(w, [...path]);
    for (const n of near[cell]) if (!used[n]) walk(n, next, w);
    used[cell] = false;
    path.pop();
  };
  for (let i = 0; i < grid.length; i++) walk(i, trie, "");
  return found;
}

/** Whether `path` (cell indexes) is a real trace in a grid of `size`: neighbours each step, no cell twice. */
export function isPath(path: number[], size: number): boolean {
  const near = neighbours(size);
  return (
    path.length > 0 &&
    new Set(path).size === path.length &&
    path.every((cell, i) => cell >= 0 && cell < size * size && (i === 0 || near[path[i - 1]].includes(cell)))
  );
}

/** A path for `word` in the grid (cell indexes), or null if it can't be traced. */
export function findPath(letters: string, word: string): number[] | null {
  const grid = letters.toLowerCase();
  return trace(grid, neighbours(sideOf(grid)), word);
}

/** findPath, with the grid in lower case and its neighbours already worked out. */
function trace(grid: string, near: number[][], word: string): number[] | null {
  const used = Array.from({ length: grid.length }, () => false);
  const path: number[] = [];
  const go = (cell: number, i: number): boolean => {
    if (used[cell] || grid[cell] !== word[i]) return false;
    used[cell] = true;
    path.push(cell);
    if (i === word.length - 1) return true;
    for (const n of near[cell]) if (go(n, i + 1)) return true;
    used[cell] = false;
    path.pop();
    return false;
  };
  for (let i = 0; i < grid.length; i++) if (go(i, 0)) return path;
  return null;
}

/**
 * Every word from `words` that can be traced in the grid, without building a letter tree (lighter on memory than
 * `solve`, for the Worker): skip any word with two letters in a row that aren't neighbours anywhere in the grid, which
 * is nearly all of them, then trace the rest.
 */
export function findWords(letters: string, words: readonly string[], minLength = 3): string[] {
  const grid = letters.toLowerCase();
  const near = neighbours(sideOf(grid));
  // Which letters are next to which: 1 at (one's character code * 128 + the other's).
  const pairs = new Uint8Array(128 * 128);
  near.forEach((cells, i) => cells.forEach((n) => (pairs[grid.charCodeAt(i) * 128 + grid.charCodeAt(n)] = 1)));
  const out: string[] = [];
  outer: for (const word of words) {
    if (word.length < minLength || word.length > grid.length) continue;
    for (let i = 1; i < word.length; i++) if (!pairs[word.charCodeAt(i - 1) * 128 + word.charCodeAt(i)]) continue outer;
    if (trace(grid, near, word)) out.push(word);
  }
  return out;
}
