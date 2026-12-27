import { expect, test } from "vitest";
import { isComputer } from "./engine";

test("music plays on in a hidden page on computers only", () => {
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
  expect(isComputer(mac, 0)).toBe(true);
  expect(isComputer("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0", 10)).toBe(true); // (A touch screen laptop.)
  expect(isComputer("Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) Chrome/140.0", 10)).toBe(true);
  expect(isComputer("Mozilla/5.0 (X11; Linux x86_64) Chrome/140.0", 0)).toBe(true);

  expect(isComputer(mac, 5)).toBe(false); // An iPad.
  expect(isComputer("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile Safari/604.1", 5)).toBe(false);
  expect(isComputer("Mozilla/5.0 (Linux; Android 14; Pixel 7) Chrome/140.0 Mobile", 5)).toBe(false);
  expect(isComputer("Mozilla/5.0 (Web0S; Linux/SmartTV) Chrome/87.0", 0)).toBe(false);
  expect(isComputer("Mozilla/5.0 (SMART-TV; Linux; Tizen 7.0) Chrome/94.0 TV", 0)).toBe(false);
});
