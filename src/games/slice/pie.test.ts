// The short names on the pie's slices while a category's being played (Pie.tsx sliceName).
import { describe, expect, it } from "vitest";
import { sliceName } from "./components/Pie";

describe("a slice's short name", () => {
  it("is a person's surname", () => {
    expect(sliceName("Stephen Curry", 18, true)).toBe("Curry");
  });

  it("is a short answer as it is, without a leading The", () => {
    expect(sliceName("Despacito", 18, false)).toBe("Despacito");
    expect(sliceName("The Incredibles", 18, false)).toBe("Incredibles");
  });

  it("is the whole answer or nothing, never a cut-down one", () => {
    expect(sliceName("United States", 36, false)).toBe("United States");
    expect(sliceName("United States", 12, false)).toBeNull();
  });

  it("is left off a slice too thin to hold it", () => {
    expect(sliceName("Despacito", 11, false)).toBeNull();
    expect(sliceName("Despacito", 12, false)).toBe("Despacito");
  });
});
