// An old Chromium dressed as an LG TV's browser, for testing what the site looks like on a TV (docs/testing.md: "Testing on a
// TV"). LG's 2022 TVs browse with Chromium 87, so features newer than that (aspect-ratio, color-mix, :has()...) don't
// work there; this browser is the same version, so they don't work here either.
//
//   node scripts/tv/browser.mjs open [url]    a window you can use, at the TV's size
//   node scripts/tv/browser.mjs start         the same, without a window, for driving from the commands below
//   node scripts/tv/browser.mjs goto <url>    load a page
//   node scripts/tv/browser.mjs eval <js>     run JavaScript in the page and print the result (await works)
//   node scripts/tv/browser.mjs shot <file>   save a screenshot (PNG)
//   node scripts/tv/browser.mjs key <key>     press a key, like ArrowRight or Enter (the remote's buttons)
//   node scripts/tv/browser.mjs stop          close it
//
// The browser itself isn't in the repo: it's Chromium 87.0.4280 (build 812851) from Chromium's snapshot store, in
// ~/.cache/yakpack-tv (see docs/testing.md for the download). It's an Intel build, so Apple Silicon Macs need Rosetta.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const HOME = join(homedir(), ".cache", "yakpack-tv");
const CHROMIUM = join(HOME, "chrome-mac", "Chromium.app", "Contents", "MacOS", "Chromium");
const PORT = 9333;
const SITE = "http://yakpack.localhost:8787";
/** What an LG TV (webOS 22) says it is, so the site treats this as a TV. */
const USER_AGENT =
  "Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/87.0.4280.88 Safari/537.36 WebAppManager";
const [WIDTH, HEIGHT] = [1920, 1080];

const [command, ...args] = process.argv.slice(2);

function launch(headless, url = `${SITE}/tv`) {
  if (!existsSync(CHROMIUM)) throw new Error(`No browser at ${CHROMIUM}: see "Testing on a TV" in docs/testing.md.`);
  mkdirSync(join(HOME, "profile"), { recursive: true });
  const flags = [
    `--user-data-dir=${join(HOME, "profile")}`,
    `--user-agent=${USER_AGENT}`,
    `--window-size=${WIDTH},${HEIGHT}`,
    `--remote-debugging-port=${PORT}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--autoplay-policy=no-user-gesture-required",
    ...(headless ? ["--headless", "--hide-scrollbars"] : []),
    url,
  ];
  spawn(CHROMIUM, flags, { detached: true, stdio: "ignore" }).unref();
  console.log(`Chromium 87 as an LG TV, ${WIDTH} × ${HEIGHT}${headless ? ", no window" : ""}: ${url}`);
}

/** The page's DevTools connection, with a `send(method, params)` that waits for the answer. */
async function page() {
  let targets;
  for (let i = 0; i < 40 && !targets; i++) {
    targets = await fetch(`http://127.0.0.1:${PORT}/json`)
      .then((r) => r.json())
      .catch(() => new Promise((r) => setTimeout(r, 250)));
  }
  const target = targets?.find((t) => t.type === "page");
  if (!target) throw new Error("The TV browser isn't running: start it first (start or open).");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && waiting.has(msg.id)) {
      waiting.get(msg.id)(msg);
      waiting.delete(msg.id);
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      waiting.set(++id, (msg) => (msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result)));
      ws.send(JSON.stringify({ id, method, params }));
    });
  // (Headless windows don't take --window-size for the page: set it here too.)
  await send("Emulation.setDeviceMetricsOverride", { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
  return { send, close: () => ws.close() };
}

const KEYS = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Enter: 13, Backspace: 8, Escape: 27 };

const run = {
  open: () => launch(false, args[0]),
  start: () => launch(true, args[0]),
  async goto() {
    const p = await page();
    const url = args[0].startsWith("/") ? SITE + args[0] : args[0];
    await p.send("Page.navigate", { url });
    await new Promise((r) => setTimeout(r, 1500));
    p.close();
  },
  async eval() {
    const p = await page();
    const { result, exceptionDetails } = await p.send("Runtime.evaluate", {
      expression: `(async () => { return (${args.join(" ")}); })()`,
      awaitPromise: true,
      returnByValue: true,
    });
    console.log(
      exceptionDetails
        ? `Error: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`
        : JSON.stringify(result.value, null, 2),
    );
    p.close();
  },
  async shot() {
    const p = await page();
    const { data } = await p.send("Page.captureScreenshot", { format: "png" });
    writeFileSync(args[0], Buffer.from(data, "base64"));
    console.log(`Saved ${args[0]}`);
    p.close();
  },
  async key() {
    const p = await page();
    const key = args[0];
    const code = KEYS[key] ?? key.toUpperCase().charCodeAt(0);
    const text = key.length === 1 ? key : key === "Enter" ? "\r" : undefined;
    const base = { key, code: key, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code };
    await p.send("Input.dispatchKeyEvent", { type: text ? "keyDown" : "rawKeyDown", ...base, text });
    await p.send("Input.dispatchKeyEvent", { type: "keyUp", ...base });
    p.close();
  },
  async stop() {
    const p = await page().catch(() => null);
    // (It closes without answering: don't wait for one.)
    if (p) void p.send("Browser.close").catch(() => {});
    await new Promise((r) => setTimeout(r, 500));
    console.log("Closed.");
    process.exit(0);
  },
};

if (!run[command]) {
  console.log("Use: open [url] | start [url] | goto <url> | eval <js> | shot <file> | key <key> | stop");
  process.exit(1);
}
await run[command]();
