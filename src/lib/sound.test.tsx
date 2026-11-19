// Sound effects (sound.ts), with a stand-in for the browser's audio engine: nothing plays before a tap, every sound
// can be played, muting is remembered, and the same sound twice at once plays once.
import { beforeAll, describe, expect, it, vi } from "vitest";
import { FakeAudioContext } from "../test/audio";
import { isMuted, play, rightLength, setMuted, type SoundName } from "./sound";

const SOUNDS: SoundName[] = [
  "join",
  "start",
  "next",
  "tick",
  "tickLast",
  "timesUp",
  "winner",
  "gameOver",
  "yourTurn",
  "right",
  "heartbreak",
  "out",
  "allFound",
  "roundOver",
  "skip",
  "lockIn",
  "batCrack",
  "strike",
  "homeRun",
  "close",
  "okay",
  "wayOff",
  "letter",
  "word",
  "themeWord",
  "hiddenWord",
  "alreadyFound",
  "notWord",
];

const tap = () => window.dispatchEvent(new Event("click"));
/** Let the 80ms "same sound twice" window pass. */
const pause = () => new Promise((r) => setTimeout(r, 90));

beforeAll(() => {
  (window as unknown as { AudioContext: unknown }).AudioContext = FakeAudioContext;
});

describe("sound", () => {
  it("plays nothing until the player has tapped something", () => {
    play("join");
    expect(FakeAudioContext.made).toEqual([]);
    tap();
    expect(FakeAudioContext.made).toContain("Gain");
    expect(FakeAudioContext.made).toContain("DynamicsCompressor");
    // A moment of silence plays on that first tap, even though the engine started out running (as it often does after
    // a reload): iPhones only switch sound on once something has played during a tap.
    expect(FakeAudioContext.made.filter((k) => k === "BufferSource")).toHaveLength(1);
    // Later taps don't need it while sound is on.
    tap();
    expect(FakeAudioContext.made.filter((k) => k === "BufferSource")).toHaveLength(1);
  });

  it.each(SOUNDS)("plays %s", (name) => {
    tap();
    const before = FakeAudioContext.made.length;
    play(name, { volume: 0.5, delay: 0.1, points: 30 });
    expect(FakeAudioContext.made.length).toBeGreaterThan(before);
  });

  it("plays the same sound twice at once only once", async () => {
    tap();
    await pause();
    const before = FakeAudioContext.made.length;
    play("tick");
    const once = FakeAudioContext.made.length;
    play("tick");
    expect(FakeAudioContext.made.length).toBe(once);
    expect(once).toBeGreaterThan(before);
  });

  it("plays every letter of a quick Dibs drag, however close together", async () => {
    tap();
    await pause();
    const before = FakeAudioContext.made.length;
    play("letter", { step: 0 });
    const one = FakeAudioContext.made.length - before;
    play("letter", { step: 1 });
    expect(FakeAudioContext.made.length - before).toBe(one * 2);
  });

  it("stays quiet while muted, and remembers it", async () => {
    tap();
    await pause();
    setMuted(true);
    expect(isMuted()).toBe(true);
    expect(localStorage.getItem("games:sound-muted")).toBe("1");
    const before = FakeAudioContext.made.length;
    play("winner");
    expect(FakeAudioContext.made.length).toBe(before);
    setMuted(false);
    play("winner");
    expect(FakeAudioContext.made.length).toBeGreaterThan(before);
  });

  it("stays quiet while the page is in a background tab", async () => {
    tap();
    await pause();
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    const before = FakeAudioContext.made.length;
    play("letter", { step: 0 });
    expect(FakeAudioContext.made.length).toBe(before);
    hidden.mockRestore();
    play("letter", { step: 0 });
    expect(FakeAudioContext.made.length).toBeGreaterThan(before);
  });

  it("asks for sound back when the phone paused it, skipping the sound", async () => {
    tap();
    await pause();
    const [ctx] = FakeAudioContext.instances;
    ctx.state = "suspended";
    const resumed = ctx.resumed;
    const before = FakeAudioContext.made.length;
    play("join");
    expect(ctx.resumed).toBe(resumed + 1);
    expect(FakeAudioContext.made.length).toBe(before);
    // Coming back to the page wakes it too.
    ctx.state = "suspended";
    document.dispatchEvent(new Event("visibilitychange"));
    expect(ctx.resumed).toBe(resumed + 2);
  });

  it("gives a bigger slice a longer run of notes", () => {
    expect(rightLength(40)).toBeGreaterThan(rightLength(5));
  });
});
