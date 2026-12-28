// Where `npm run dailies` keeps its notes and screenshots (dailies.spec.ts).
import { appendFileSync, mkdirSync, rmSync } from "node:fs";

/** An empty folder for one game at one width. @param {string} name */
export function emptyFolder(name) {
  const folder = `.wrangler/dailies/${name}`;
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  return folder;
}

/** @param {string} folder @param {string[]} lines */
export const addNotes = (folder, lines) => appendFileSync(`${folder}/notes.md`, `${lines.join("\n")}\n`);
