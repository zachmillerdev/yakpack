import { describe, expect, it } from "vitest";
import { describeError } from "./errors";

const at = (thrown: unknown, url = "https://yakpack.fun/slice") => describeError(thrown, url, "b1");

describe("describeError", () => {
  it("says what broke and where, without ids or searches", () => {
    const err = new TypeError("x is undefined");
    err.stack = "TypeError: x is undefined\n    at Room (https://yakpack.fun/assets/Room-1a.js?v=2:3:14)";
    expect(at(err, "https://yakpack.fun/slice/results/abc123?room=WXYZ")).toEqual({
      message: "TypeError: x is undefined",
      stack: "TypeError: x is undefined\n    at Room (/assets/Room-1a.js:3:14)",
      path: "/slice/results/:id",
      build: "b1",
    });
    expect(at("https://yakpack.fun/dibs?room=WXYZ broke")?.message).toBe("/dibs broke");
    expect(at(undefined)?.message).toBe("undefined");
  });

  it("leaves out dropped connections, cancelled requests, browser quirks and extensions", () => {
    const extension = new Error("nope");
    extension.stack = "Error: nope\n    at chrome-extension://abc/x.js:1:1";
    const noise = [
      new TypeError("Failed to fetch"),
      new TypeError("Load failed"),
      new TypeError("NetworkError when attempting to fetch resource."),
      new DOMException("The user aborted a request.", "AbortError"),
      "Script error.",
      "ResizeObserver loop completed with undelivered notifications.",
      extension,
    ];
    expect(noise.map((n) => at(n))).toEqual(noise.map(() => null));
  });

  it("keeps a page's code failing to load, and cuts long errors", () => {
    expect(at(new TypeError("Failed to fetch dynamically imported module: https://yakpack.fun/assets/Dibs.js"))?.message).toBe(
      "TypeError: Failed to fetch dynamically imported module: /assets/Dibs.js",
    );
    expect(at(new Error("a".repeat(5000)))?.message).toHaveLength(300);
  });
});
