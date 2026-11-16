// The phone keyboard workaround (viewport.ts): after the visible area changes size, the page is scrolled back from
// past its end.
import { renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { clampScroll, useFixScrollAfterKeyboard } from "./viewport";

afterEach(() => vi.restoreAllMocks());

it("scrolls back to the real bottom when the page is past it", () => {
  vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(1000);
  vi.spyOn(window, "innerHeight", "get").mockReturnValue(600);
  vi.spyOn(window, "scrollY", "get").mockReturnValue(700);
  const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  clampScroll();
  expect(scrollTo).toHaveBeenCalledWith(0, 400);
  scrollTo.mockClear();
  vi.spyOn(window, "scrollY", "get").mockReturnValue(100);
  clampScroll();
  expect(scrollTo).not.toHaveBeenCalled();
});

it("checks when the visible area changes size, and again once the keyboard has closed", () => {
  vi.useFakeTimers();
  const viewport = new EventTarget();
  vi.stubGlobal("visualViewport", viewport);
  vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(1000);
  vi.spyOn(window, "innerHeight", "get").mockReturnValue(600);
  vi.spyOn(window, "scrollY", "get").mockReturnValue(900);
  const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const { unmount } = renderHook(() => useFixScrollAfterKeyboard());
  viewport.dispatchEvent(new Event("resize"));
  expect(scrollTo).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(350);
  expect(scrollTo).toHaveBeenCalledTimes(2);
  unmount();
  viewport.dispatchEvent(new Event("resize"));
  expect(scrollTo).toHaveBeenCalledTimes(2);
});
