// The Worker's small memory caches (memo.ts).
import { afterEach, expect, it, vi } from "vitest";
import { forgetMemos, memo } from "./memo";

afterEach(() => vi.useRealTimers());

it("keeps a value until it's too old", () => {
  vi.useFakeTimers();
  const cache = memo<number>(1_000);
  cache.set("a", 1);
  vi.advanceTimersByTime(999);
  expect(cache.get("a")).toBe(1);
  vi.advanceTimersByTime(1);
  expect(cache.get("a")).toBeUndefined();
});

it("starts over when full, and can forget one or all", () => {
  const cache = memo<string>(60_000, 2);
  cache.set("a", "A");
  cache.set("b", "B");
  cache.set("c", "C");
  expect([cache.get("a"), cache.get("b"), cache.get("c")]).toEqual([undefined, undefined, "C"]);
  cache.delete("c");
  expect(cache.get("c")).toBeUndefined();
  cache.set("d", "D");
  forgetMemos();
  expect(cache.get("d")).toBeUndefined();
});
