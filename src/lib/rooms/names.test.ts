import { describe, expect, it } from "vitest";
import { NAME_MAX_LENGTH, cleanName } from "../../games/ballpark/protocol";
import { DEFAULT_NAMES, defaultName, isDefaultName } from "./names";

describe("default names", () => {
  it("are all different, fit a name box and are recognized as defaults", () => {
    expect(new Set(DEFAULT_NAMES).size).toBe(DEFAULT_NAMES.length);
    expect(DEFAULT_NAMES.filter((n) => n.length > NAME_MAX_LENGTH || !isDefaultName(n.toUpperCase()))).toEqual([]);
  });

  it("never gives a name someone in the room has, in any capitals", () => {
    const last = DEFAULT_NAMES.at(-1)!;
    const taken = DEFAULT_NAMES.slice(0, -1).map((n) => n.toLowerCase());
    for (const random of [0, 0.5, 0.999]) expect(defaultName(taken, () => random)).toBe(last);
  });

  it("numbers them once they're all taken, skipping numbers in use", () => {
    const name = defaultName([...DEFAULT_NAMES, "yak 2"]);
    expect(name).toBe("Yak 3");
    expect(isDefaultName(name)).toBe(true);
  });

  it("leaves names people picked alone", () => {
    expect(["Ann", "Yak", "Yak Attack", "Shy"].filter(isDefaultName)).toEqual([]);
  });
});

describe("cleanName", () => {
  it("keeps 8 characters, with no space left at the end", () => {
    expect(cleanName("  Christophe ")).toBe("Christop");
    expect(cleanName("Michael   Smith")).toBe("Michael");
    expect(cleanName("Samantha")).toBe("Samantha");
  });
});
