// Dibs' data on the server: the word list, the theme lists and the pre-made grids (all built by
// scripts/dibs/build.mjs), and working out everything about one grid. The browser never loads the word list: the
// server sends each grid's words.
import WORDS from "../src/games/dibs/data/words";
import GRIDS from "../src/games/dibs/data/grids.json";
import THEME_WORDS from "../src/games/dibs/data/themes.json";
import { findWords } from "../src/games/dibs/solver";
import { pointsFor } from "../src/games/dibs/settings";
import type { PublicGrid } from "../src/games/dibs/protocol";

let words: string[] | null = null;
const allWords = () => (words ??= WORDS.split("\n"));

const grids = GRIDS as Record<string, Record<string, string[]>>;
const themeWords = THEME_WORDS as Record<string, string[]>;

/** One pre-made grid. Its id is "<size>-<theme>-<index>", like "5-food-12". */
export interface GridRecord {
  id: string;
  size: number;
  theme: string;
  letters: string;
  hidden: string;
}

export function gridById(id: string): GridRecord | null {
  const [size, theme, index] = id.split("-");
  const entry = grids[size]?.[theme]?.[Number(index)];
  if (!entry) return null;
  const [letters, hidden] = entry.split(":");
  return { id, size: Number(size), theme, letters, hidden };
}

/** Every grid of a size, by id (the Daily's picks come from the 5×5 ones). */
export function gridIds(size: number): string[] {
  return Object.entries(grids[String(size)] ?? {}).flatMap(([theme, list]) => list.map((_, i) => `${size}-${theme}-${i}`));
}

/** A random grid of a size, avoiding the themes in `avoid` when there's another. */
export function randomGrid(size: number, avoid: string[] = []): GridRecord {
  const themes = Object.keys(grids[String(size)] ?? {});
  const fresh = themes.filter((t) => !avoid.includes(t));
  const pool = fresh.length ? fresh : themes;
  const theme = pool[Math.floor(Math.random() * pool.length)];
  const index = Math.floor(Math.random() * grids[String(size)][theme].length);
  return gridById(`${size}-${theme}-${index}`)!;
}

const solved = new Map<string, PublicGrid>();

/** Everything the players need about a grid: every word in it, which are theme words, and the hidden word. */
export function publicGrid(grid: GridRecord): PublicGrid {
  let out = solved.get(grid.id);
  if (!out) {
    const found = findWords(grid.letters, allWords());
    const theme = new Set(themeWords[grid.theme] ?? []);
    out = {
      letters: grid.letters,
      size: grid.size,
      theme: grid.theme,
      words: found,
      themeWords: found.filter((w) => theme.has(w)),
      hidden: grid.hidden,
    };
    solved.set(grid.id, out);
  }
  return out;
}

/** What scoring needs to know about a grid: its theme words and hidden word. */
export type ScoringGrid = Pick<PublicGrid, "letters" | "size" | "theme" | "themeWords" | "hidden">;

const scored = new Map<string, ScoringGrid>();

/**
 * A grid's theme words and hidden word, found by searching only the theme's list (about 1,000 words) rather than the
 * whole word list. Enough to score a finished game, and far quicker than publicGrid for a fresh Worker.
 */
export function scoringGrid(grid: GridRecord): ScoringGrid {
  let out = scored.get(grid.id);
  if (!out) {
    out = {
      letters: grid.letters,
      size: grid.size,
      theme: grid.theme,
      themeWords: findWords(grid.letters, themeWords[grid.theme] ?? []),
      hidden: grid.hidden,
    };
    scored.set(grid.id, out);
  }
  return out;
}

/** A word's points in this grid. */
export function wordPoints(grid: ScoringGrid, word: string): number {
  return pointsFor(word, { theme: grid.themeWords.includes(word), hidden: word === grid.hidden });
}

/** The best `count` theme words not in `found`, most points first (theme words, so players will know them). */
export function bestMissed(grid: ScoringGrid, found: Set<string>, count = 5): { word: string; points: number; theme: boolean }[] {
  return grid.themeWords
    .filter((w) => !found.has(w) && w !== grid.hidden)
    .map((word) => ({ word, points: wordPoints(grid, word), theme: true }))
    .sort((a, b) => b.points - a.points || a.word.localeCompare(b.word))
    .slice(0, count);
}
