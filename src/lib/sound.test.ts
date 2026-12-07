// @vitest-environment happy-dom
// The audio engine (sound.ts): made on the first tap, closed while the page is hidden (with Safari's "playback" mode
// off), and swapped for a new one after the phone pauses it: iPhones can bring sound that kept going in the background
// back with sounds a second or two late.
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Any audio node or setting: every property is another and every call returns another, so any sound can be "played".
 * Numbers come out as 0.
 */
function anything(): unknown {
  const values = new Map<PropertyKey, unknown>();
  return new Proxy(() => {}, {
    get: (_t, key) => {
      if (key === Symbol.toPrimitive) return () => 0;
      if (key === "then" || typeof key === "symbol") return undefined;
      if (!values.has(key)) values.set(key, anything());
      return values.get(key);
    },
    set: (_t, key, value) => {
      values.set(key, value);
      return true;
    },
    apply: () => anything(),
  });
}

/** A stand-in for the browser's audio engine, keeping count of what's made and closed. */
class FakeEngine extends EventTarget {
  static made: FakeEngine[] = [];
  state: "suspended" | "running" | "interrupted" | "closed" = "suspended";
  sampleRate = 48_000;
  currentTime = 0;
  destination = anything();
  closed = false;
  constructor() {
    super();
    FakeEngine.made.push(this);
    // Every other create… (createOscillator, createBiquadFilter…) makes a node that takes anything.
    return new Proxy(this, {
      get: (target, key, receiver) => {
        if (typeof key === "string" && key.startsWith("create") && !(key in target)) return () => anything();
        const value = Reflect.get(target, key, receiver);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
  }
  createBuffer(_channels: number, length: number) {
    return { length, sampleRate: this.sampleRate, duration: length / this.sampleRate, getChannelData: () => new Float32Array(length) };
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

let sound: typeof import("./sound");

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
  localStorage.clear();
  // Registers its tap and visibility listeners on import.
  sound = await import("./sound");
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

  it("is started by the start of a touch too (tracing a word is a drag, not a tap)", () => {
    window.dispatchEvent(new Event("pointerdown"));
    expect(FakeEngine.made).toHaveLength(1);
    expect(FakeEngine.made[0].state).toBe("running");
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

describe("what the sound button shows", () => {
  it("is off until the browser lets sound play, then on", () => {
    expect(sound.soundState()).toBe("waiting");
    tap();
    expect(sound.soundState()).toBe("on");
  });

  it("is off while the phone has paused sound, and while it's muted", () => {
    tap();
    FakeEngine.made[0].setState("interrupted");
    expect(sound.soundState()).toBe("waiting");
    tap();
    sound.setMuted(true);
    expect(sound.soundState()).toBe("off");
  });

  it("comes on with one tap on it, without changing the setting", () => {
    expect(sound.soundState()).toBe("waiting");
    expect(sound.isMuted()).toBe(false);
    sound.soundOn();
    expect(sound.soundState()).toBe("on");
    expect(sound.isMuted()).toBe(false);
  });

  it("is shown on the button: off until sound can play, one tap brings it back, the next mutes it", async () => {
    const { default: SoundToggle } = await import("../games/ballpark/components/SoundToggle");
    render(createElement(SoundToggle));
    const button = screen.getByRole("button");
    expect(button).toHaveAttribute("aria-label", "Turn sound on");
    expect(button).toHaveAttribute("title", "Tap for sound");
    // A whole tap: the start and end of it reach sound.ts (which starts sound) before the click does.
    const press = () => {
      fireEvent.pointerDown(button);
      fireEvent.pointerUp(button);
      fireEvent.click(button);
    };
    press();
    await waitFor(() => expect(button).toHaveAttribute("aria-label", "Turn sound off"));
    expect(sound.isMuted()).toBe(false);
    // A while later (a tap that just started sound doesn't also turn it off).
    const now = performance.now();
    vi.spyOn(performance, "now").mockReturnValue(now + 5000);
    press();
    expect(button).toHaveAttribute("aria-label", "Turn sound on");
    expect(button).toHaveAttribute("title", "Sound is off");
    expect(sound.isMuted()).toBe(true);
    cleanup();
  });
});
