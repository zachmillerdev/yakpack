import { expect, it } from "vitest";
import { codeIn } from "./protocol";

it.each([
  ["kq", "KQ"],
  ["kqtr", "KQTR"],
  [" KQTR", "KQTR"],
  ["KQ TR\n", "KQTR"],
  ["KQTRX", "KQTR"],
  ["https://yakpack.fun/slice?room=KQTR", "KQTR"],
  ["Join my game: https://yakpack.fun/dibs?from=x&room=kqtr", "KQTR"],
])("reads the room code in %j", (text, code) => {
  expect(codeIn(text)).toBe(code);
});
