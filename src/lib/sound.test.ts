// @vitest-environment happy-dom
// The audio engine (sound.ts): made on the first tap, closed while the page is hidden (with Safari's "playback" mode
// off), and swapped for a new one after the phone pauses it: iPhones can bring sound that kept going in the background
// back with sounds a second or two late.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** A stand-in for the browser's audio engine: just enough for sound.ts, keeping count of what's made and closed. */
class FakeEngine extends EventTarget {
  static made: FakeEngine[] = [];
  state: "suspended" | "running" | "interrupted" | "closed" = "suspended";
  sampleRate = 48_000;
  currentTime = 0;
  destination = {};
  closed = false;
  constructor() {
    super();
    FakeEngine.made.push(this);
  }
  private node() {
    return { gain: { value: 1, setTargetAtTime() {} }, connect: (n: unknown) => n ?? this.node(), disconnect() {} };
  }
  createGain() {
    return this.node();
  }
  createDynamicsCompressor() {
    const v = () => ({ value: 0 });
    return { ...this.node(), threshold: v(), knee: v(), ratio: v(), attack: v(), release: v() };
  }
  createBuffer(_channels: number, length: number) {
    return { getChannelData: () => new Float32Array(length) };
  }
  createBufferSource() {
    return { ...this.node(), buffer: null, start() {}, stop() {} };
  }
  /** What the phone does: the engine's state changes, and it says so. */
  setState(state: FakeEngine["state"]) {
    this.state = state;
    this.dispatchEvent(new Event("statechange"));
  }
  resume() {
    if (this.state !== "running") this.setState("running");
    return Promise.resolve();
  }
  close() {
    this.closed = true;
    this.state = "closed";
    return Promise.resolve();
  }
}

function tap() {
  window.dispatchEvent(new Event("pointerup"));
}

function setHidden(hidden: boolean) {
  Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
  document.dispatchEvent(new Event("visibilitychange"));
}

/** The listeners each test's copy of sound.ts adds, taken off after it, so the next copy is the only one listening. */
let added: [EventTarget, string, EventListenerOrEventListenerObject | null, AddEventListenerOptions | boolean | undefined][] = [];

/** Safari's audio session: "playback" plays like a video, even on silent; "auto" is the usual. */
let session: { type: string };

beforeEach(async () => {
  FakeEngine.made = [];
  session = { type: "auto" };
  Object.defineProperty(navigator, "audioSession", { configurable: true, value: session });
  added = [];
  for (const target of [window, document]) {
    const add = target.addEventListener.bind(target);
    vi.spyOn(target, "addEventListener").mockImplementation((type, listener, options) => {
      added.push([target, type, listener, options]);
      add(type, listener, options);
    });
  }
  vi.stubGlobal("AudioContext", FakeEngine);
  setHidden(false);
  vi.resetModules();
  // Registers its tap and visibility listeners on import.
  await import("./sound");
});

afterEach(() => {
  for (const [target, type, listener, options] of added) target.removeEventListener(type, listener, options);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the audio engine", () => {
  it("is made on the first tap and kept after that", () => {
    expect(session.type).toBe("playback");
    expect(FakeEngine.made).toHaveLength(0);
    tap();
    tap();
    tap();
    expect(FakeEngine.made).toHaveLength(1);
    expect(FakeEngine.made[0].state).toBe("running");
  });

  it("is closed while the page is hidden, and a new one is made when it's back", () => {
    tap();
    setHidden(true);
    expect(FakeEngine.made[0].closed).toBe(true);
    expect(session.type).toBe("auto");
    setHidden(false);
    expect(session.type).toBe("playback");
    expect(FakeEngine.made).toHaveLength(2);
    expect(FakeEngine.made[1].state).toBe("running");
    tap();
    expect(FakeEngine.made).toHaveLength(2);
  });

  it("isn't made by the page being hidden and shown before any tap", () => {
    setHidden(true);
    setHidden(false);
    expect(FakeEngine.made).toHaveLength(0);
  });

  it("is swapped after the phone paused it (a call)", () => {
    tap();
    FakeEngine.made[0].setState("interrupted");
    tap();
    expect(FakeEngine.made).toHaveLength(2);
    expect(FakeEngine.made[0].closed).toBe(true);
  });

  it("isn't swapped for starting out paused, before it ever ran", () => {
    tap();
    tap();
    expect(FakeEngine.made).toHaveLength(1);
  });
});
