// Every class a component asks its CSS module for is there. A missing one is only `undefined`, which no other check
// notices: the footers' `ui.small` was never written, so Leave room was taller than the buttons beside it.
import { globSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, it } from "vitest";

/** @param {string} path */
const classesIn = (path) =>
  new Set(
    readFileSync(path, "utf8")
      .replace(/\/\*.*?\*\//gs, "")
      .match(/(?<=\.)[A-Za-z_][\w-]*/g),
  );

/**
 * The classes a file uses that aren't in the CSS module they're from. Only ones read by name: `styles[level]` can't be checked.
 * @param {string} path
 * @param {string} text
 */
const missing = (path, text) =>
  [...text.matchAll(/^import (\w+) from "(\.[^"]+\.module\.css)";$/gm)].flatMap(([, name, from]) => {
    const has = classesIn(join(dirname(path), /** @type {string} */ (from)));
    const used = text.replace(/[\w-]+\.module\.css/g, "").matchAll(new RegExp(`(?<![\\w.])${name}\\.([A-Za-z_]\\w*)`, "g"));
    return [...used].filter((m) => !has.has(/** @type {string} */ (m[1]))).map((m) => `${path}: ${m[0]}`);
  });

const files = globSync("src/**/*.tsx").map((path) => ({ path, text: readFileSync(path, "utf8") }));

it("only uses classes that exist", () => {
  expect(files.length).toBeGreaterThan(100);
  expect(files.flatMap(({ path, text }) => missing(path, text))).toEqual([]);
});

it("notices one that doesn't", () => {
  const text = 'import ui from "./ui.module.css";\nconst a = [ui.btn, ui.nowhere];';
  expect(missing("src/lib/ui/x.tsx", text)).toEqual(["src/lib/ui/x.tsx: ui.nowhere"]);
});

it("has one room footer, not one per game", () => {
  const own = files.filter(({ text }) => /from "[^"]*\/LeaveRoom"/.test(text)).map(({ path }) => path);
  expect(own).toEqual(["src/lib/rooms/RoomFooter.tsx"]);
});
