import { expect, it, vi } from "vitest";
import { onWake, wakeJungle } from "./wake";

it("wakes the jungle each time, until it's gone", () => {
  const wake = vi.fn<() => void>();
  const stop = onWake(wake);
  wakeJungle();
  wakeJungle();
  expect(wake).toHaveBeenCalledTimes(2);
  stop();
  wakeJungle();
  expect(wake).toHaveBeenCalledTimes(2);
});
