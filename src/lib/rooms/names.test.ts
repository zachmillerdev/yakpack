import { describe, expect, it } from "vitest";
import { NAME_MAX_LENGTH } from "../../games/ballpark/protocol";
import { DEFAULT_NAMES, defaultName, isDefaultName } from "./names";

describe("default names", () => {
  it("are short, and all different", () => {
    expect(DEFAULT_NAMES.every((n) => n.length <= NAME_MAX_LENGTH)).toBe(true);
    expect(new Set(DEFAULT_NAMES).size).toBe(DEFAULT_NAMES.length);
  });

  it("picks one nobody in the room has, in any case, then numbered yaks", () => {
    const taken = DEFAULT_NAMES.slice(1).map((n) => n.toUpperCase());
    expect(defaultName(taken)).toBe(DEFAULT_NAMES[0]);
    expect(defaultName(DEFAULT_NAMES)).toBe("Yak 2");
    expect(defaultName([...DEFAULT_NAMES, "yak 2"])).toBe("Yak 3");
  });

  it("knows a default name from one someone picked", () => {
    expect(isDefaultName("shy yak")).toBe(true);
    expect(isDefaultName("Yak 4")).toBe(true);
    expect(isDefaultName("Yak")).toBe(false);
    expect(isDefaultName("Zach")).toBe(false);
  });
});
