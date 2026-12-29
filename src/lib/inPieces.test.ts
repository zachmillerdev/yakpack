import { expect, test } from "vitest";
import { inPieces } from "./inPieces";

/** Keeps busy for this long. */
const work = (ms: number) => {
  const until = performance.now() + ms;
  while (performance.now() < until);
};

test("lets other things run while the work's going on", async () => {
  let finished = false;
  let ranDuring = false;
  setTimeout(() => (ranDuring = !finished), 0);
  const result = await inPieces(
    (function* () {
      for (let i = 0; i < 40; i++) {
        work(3);
        yield;
      }
      finished = true;
      return "done";
    })(),
  );
  expect(result).toBe("done");
  expect(ranDuring).toBe(true);
});

test("passes on what goes wrong", async () => {
  await expect(
    inPieces(
      // eslint-disable-next-line require-yield -- it fails before it could.
      (function* () {
        throw new Error("no good");
      })(),
    ),
  ).rejects.toThrow("no good");
});
