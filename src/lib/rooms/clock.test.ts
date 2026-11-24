// The room server's clock (clock.ts): how far off this device's clock is, from the times the server sends.
import { afterEach, describe, expect, it } from "vitest";
import { resetClock, serverNow, syncClock } from "./clock";

afterEach(resetClock);

describe("serverNow", () => {
  it("is this device's time until the server's heard from", () => {
    const now = Date.now();
    expect(Math.abs(serverNow() - now)).toBeLessThan(50);
  });

  it("follows the server when this device's clock is behind or ahead", () => {
    syncClock(10_000, 7_000);
    expect(serverNow() - Date.now()).toBeCloseTo(3_000, -2);
    resetClock();
    syncClock(7_000, 10_000);
    expect(serverNow() - Date.now()).toBeCloseTo(-3_000, -2);
  });

  it("goes by the quickest message (a slow one reads short), and lets old readings go", () => {
    syncClock(10_000, 7_000); // 3s off
    syncClock(20_000, 17_500); // arrived late
    expect(serverNow() - Date.now()).toBeCloseTo(3_000, -2);
    // The device's clock is corrected: after enough new readings, the old one's gone.
    for (let i = 0; i < 10; i++) syncClock(30_000 + i, 30_000 + i);
    expect(serverNow() - Date.now()).toBeCloseTo(0, -2);
  });
});
