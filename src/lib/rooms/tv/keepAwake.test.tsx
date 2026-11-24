import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useKeepAwake } from "./keepAwake";

type FakeLock = { released: boolean; release: () => Promise<void>; drop: () => void };

/** A stand-in for the browser's screen wake lock: the locks it's handed out. */
function fakeWakeLock() {
  const locks: FakeLock[] = [];
  const request = vi.fn<(type: string) => Promise<FakeLock>>(async () => {
    const listeners: (() => void)[] = [];
    const lock = {
      released: false,
      release: async () => {
        lock.released = true;
      },
      addEventListener: (_: string, fn: () => void) => listeners.push(fn),
      /** The browser letting go of it (the page was hidden). */
      drop: () => {
        lock.released = true;
        listeners.forEach((fn) => fn());
      },
    };
    locks.push(lock);
    return lock;
  });
  Object.defineProperty(navigator, "wakeLock", { value: { request }, configurable: true });
  return { request, locks };
}

const video = () => document.querySelector("video");
let play: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
});
afterEach(() => {
  Object.defineProperty(navigator, "wakeLock", { value: undefined, configurable: true });
  vi.restoreAllMocks();
});

it("does nothing until on, then holds a wake lock and plays a silent video, until off", async () => {
  const { request, locks } = fakeWakeLock();
  const { rerender } = renderHook(({ on }) => useKeepAwake(on), { initialProps: { on: false } });
  expect(request).not.toHaveBeenCalled();
  expect(video()).toBeNull();

  rerender({ on: true });
  await act(async () => {});
  expect(request).toHaveBeenCalledWith("screen");
  const v = video()!;
  expect(v.muted && v.loop).toBe(true);
  expect([...v.querySelectorAll("source")].map((s) => s.getAttribute("src"))).toEqual(["/tv/awake.mp4", "/tv/awake.webm"]);
  expect(play).toHaveBeenCalled();

  // A key while it's held: no second lock.
  act(() => void window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft" })));
  await act(async () => {});
  expect(request).toHaveBeenCalledTimes(1);

  // The browser lets go of it (the page was hidden for a moment): it's asked for again on the way back.
  act(() => locks[0].drop());
  act(() => void document.dispatchEvent(new Event("visibilitychange")));
  await act(async () => {});
  expect(request).toHaveBeenCalledTimes(2);

  rerender({ on: false });
  expect(locks[1].released).toBe(true);
  expect(video()).toBeNull();
});

it("lets go of a lock that comes after it's turned off", async () => {
  const { locks } = fakeWakeLock();
  const { unmount } = renderHook(() => useKeepAwake(true));
  unmount();
  await act(async () => {});
  expect(locks[0].released).toBe(true);
});

it("still plays the video in a browser without a wake lock, or one that won't play it", async () => {
  play.mockRejectedValue(new Error("not allowed"));
  const { unmount } = renderHook(() => useKeepAwake(true));
  await act(async () => {});
  expect(video()).not.toBeNull();
  expect(play).toHaveBeenCalled();
  unmount();
});

it("waits for the page to be shown", async () => {
  const { request } = fakeWakeLock();
  const hidden = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  const { unmount } = renderHook(() => useKeepAwake(true));
  await act(async () => {});
  expect(request).not.toHaveBeenCalled();
  hidden.mockReturnValue("visible");
  act(() => void document.dispatchEvent(new Event("visibilitychange")));
  await act(async () => {});
  expect(request).toHaveBeenCalledTimes(1);
  unmount();
});
