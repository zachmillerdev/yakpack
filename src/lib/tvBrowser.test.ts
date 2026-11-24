// Telling a TV's browser from a computer's or a phone's (tvBrowser.ts), by real user agents.
import { describe, expect, it } from "vitest";
import { isTvBrowser } from "./tvBrowser";

describe("isTvBrowser", () => {
  it.each([
    [
      "LG webOS",
      "Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/79.0.3945.79 Safari/537.36 WebAppManager",
    ],
    [
      "LG NetCast",
      "Mozilla/5.0 (DirectFB; Linux; ko-KR) AppleWebKit/534.26+ (KHTML, like Gecko) Version/5.0 LG Browser/5.00.00(+mouse+3D+SCREEN+TUNER; LGE; 42LM6700-UA; 04.02.00; 0x00000001;); LG NetCast.TV-2012 0",
    ],
    ["Samsung Tizen", "Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) 76.0.3809.146/6.0 TV Safari/537.36"],
    [
      "Fire TV",
      "Mozilla/5.0 (Linux; Android 9; AFTKA Build/PS7633.3445N; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.6099.230 Mobile Safari/537.36",
    ],
    [
      "Sony Bravia",
      "Mozilla/5.0 (Linux; Android 10; BRAVIA 4K VH2 Build/QTG3.200305.006.S292; wv) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/108.0.5359.128 Safari/537.36",
    ],
    ["HbbTV", "Mozilla/5.0 (Linux; Opera TV Store/5581) HbbTV/1.2.1 (; Philips; ; ; ; ) CE-HTML/1.0 NETTV/4.4.1"],
  ])("knows %s", (_, ua) => expect(isTvBrowser(ua)).toBe(true));

  it.each([
    ["Mac Chrome", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"],
    [
      "Windows Edge",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
    ],
    [
      "iPhone",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
    ],
    [
      "Android phone",
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
    ],
    [
      "Samsung phone",
      "Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36",
    ],
  ])("leaves %s alone", (_, ua) => expect(isTvBrowser(ua)).toBe(false));
});
