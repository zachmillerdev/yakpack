// The phone keyboard workaround (viewport.ts): after the visible area changes size, the page is scrolled back from
// past its end.
import { renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { clampScroll, useFixScrollAfterKeyboard, useKeepTopAboveKeyboard } from "./viewport";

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

it("scrolls back up as far as it can with the focused box still above the keyboard", () => {
  vi.useFakeTimers();
  const viewport = Object.assign(new EventTarget(), { height: 400, offsetTop: 0 });
  vi.stubGlobal("visualViewport", viewport);
  const box = document.createElement("input");
  document.body.append(box);
  let scrollY = 300;
  vi.spyOn(window, "scrollY", "get").mockImplementation(() => scrollY);
  // The box's bottom is 350px down the page.
  vi.spyOn(box, "getBoundingClientRect").mockImplementation(() => ({ bottom: 350 - scrollY }) as DOMRect);
  const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation((_x, y) => {
    scrollY = y as number;
  });
  const ref = { current: box };
  const { rerender, unmount } = renderHook(({ on }) => useKeepTopAboveKeyboard(ref, on), { initialProps: { on: false } });
  box.focus();
  viewport.dispatchEvent(new Event("resize"));
  expect(scrollTo).not.toHaveBeenCalled();
  rerender({ on: true });
  viewport.dispatchEvent(new Event("resize"));
  expect(scrollTo).toHaveBeenCalledWith(0, 0);
  // A taller page: just enough to keep the box (and a little room) in view.
  scrollY = 500;
  viewport.height = 200;
  vi.advanceTimersByTime(350);
  expect(scrollTo).toHaveBeenLastCalledWith(0, 162);
  // Not when another box has the focus.
  scrollTo.mockClear();
  box.blur();
  scrollY = 500;
  viewport.dispatchEvent(new Event("resize"));
  expect(scrollTo).not.toHaveBeenCalled();
  unmount();
  box.remove();
});
