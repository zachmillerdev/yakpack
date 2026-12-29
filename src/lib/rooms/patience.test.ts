import { expect, test } from "vitest";
import { Patience, retryDelay } from "./patience";

test("starts in between, before it knows the connection", () => {
  expect(new Patience().ms()).toBe(4000);
});

test("a quick connection is given up on sooner, but never in under 2 seconds", () => {
  const patience = new Patience();
  patience.heard(40);
  expect(patience.ms()).toBe(2000);
});

test("a slow connection is given longer, going by its slowest answer lately", () => {
  const patience = new Patience();
  for (const ms of [700, 300, 300]) patience.heard(ms);
  expect(patience.ms()).toBe(2800);
  patience.heard(3000);
  expect(patience.ms()).toBe(10_000);
  for (let i = 0; i < 10; i++) patience.heard(50);
  expect(patience.ms()).toBe(2000);
});

test("waits longer each time it gives up, so a slow connection gets through", () => {
  const patience = new Patience();
  patience.heard(40);
  const waits = [1, 2, 3, 4].map(() => {
    patience.gaveUp();
    return patience.ms();
  });
  expect(waits).toEqual([4000, 8000, 10_000, 10_000]);
});

test("connects again almost at once, then backs off to every 10 seconds", () => {
  expect([0, 1, 2, 3, 4, 5, 9].map(retryDelay)).toEqual([250, 1000, 2000, 4000, 8000, 10_000, 10_000]);
});
