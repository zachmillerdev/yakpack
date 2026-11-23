// A TV remote's arrows (useArrowKeys): the first press goes to the starting button, then each arrow moves to the nearest
// thing that way, and a text box keeps left and right until the caret reaches its end. Laid out by hand: the test
// browser has no layout, so each element is given its box.
import { render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useArrowKeys } from "./useArrowKeys";

type Box = [left: number, top: number, width: number, height: number];

/** Buttons (and a text box) at these places: [left, top, width, height]. */
function Page({ boxes, start }: { boxes: Record<string, Box>; start?: string }) {
  useArrowKeys(start);
  return (
    <div>
      {Object.keys(boxes).map((id) =>
        id === "box" ? <input key={id} id={id} defaultValue="AB" /> : <button key={id} id={id} type="button" />,
      )}
      <button id="hidden" type="button" />
    </div>
  );
}

function lay(boxes: Record<string, Box>) {
  for (const [id, [left, top, width, height]] of Object.entries(boxes)) {
    document.getElementById(id)!.getBoundingClientRect = () =>
      ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top }) as DOMRect;
  }
}

/** A key pressed on whatever has focus. */
const press = (key: string, init: KeyboardEventInit = {}) =>
  (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }));
const focused = () => document.activeElement?.id;

afterEach(() => (document.activeElement as HTMLElement | null)?.blur());

describe("useArrowKeys", () => {
  // A banner across the top, two cards under it, and a link under the right one.
  const boxes: Record<string, Box> = {
    banner: [0, 0, 400, 50],
    left: [0, 80, 190, 100],
    right: [210, 80, 190, 100],
    link: [300, 220, 60, 20],
  };

  it("starts at the starting button, then moves to the nearest thing each way", () => {
    render(<Page boxes={boxes} start="#banner" />);
    lay(boxes);
    press("ArrowDown");
    expect(focused()).toBe("banner");
    press("ArrowDown");
    expect(focused()).toBe("left");
    press("ArrowRight");
    expect(focused()).toBe("right");
    press("ArrowDown");
    expect(focused()).toBe("link");
    press("ArrowLeft");
    expect(focused()).toBe("left");
    press("ArrowUp");
    expect(focused()).toBe("banner");
    // Nothing further up: it stays.
    press("ArrowUp");
    expect(focused()).toBe("banner");
  });

  it("starts at the first thing on the page without a starting button, and leaves arrows with modifier keys alone", () => {
    render(<Page boxes={boxes} />);
    lay(boxes);
    press("ArrowDown", { shiftKey: true });
    expect(document.activeElement).toBe(document.body);
    press("ArrowDown");
    expect(focused()).toBe("banner");
    // An older TV browser's arrow, known only by its number.
    press("Unidentified", { keyCode: 40 });
    expect(focused()).toBe("left");
  });

  it("lets a text box keep left and right until the caret reaches its end", () => {
    const withBox: Record<string, Box> = { box: [0, 0, 100, 30], go: [120, 0, 60, 30] };
    render(<Page boxes={withBox} />);
    lay(withBox);
    const box = document.getElementById("box") as HTMLInputElement;
    box.focus();
    box.setSelectionRange(1, 1);
    press("ArrowRight");
    expect(focused()).toBe("box");
    box.setSelectionRange(2, 2);
    press("ArrowRight");
    expect(focused()).toBe("go");
    press("ArrowLeft");
    expect(focused()).toBe("box");
  });

  it("leaves the arrows an element keeps (data-keep-arrows) to it", () => {
    render(<Page boxes={boxes} start="#left" />);
    lay(boxes);
    document.getElementById("left")!.dataset.keepArrows = "left right";
    press("ArrowDown");
    expect(focused()).toBe("left");
    // Kept: nothing moves (the element does what it likes with it).
    press("ArrowRight");
    expect(focused()).toBe("left");
    // Not kept: up still moves.
    press("ArrowUp");
    expect(focused()).toBe("banner");
  });
});
