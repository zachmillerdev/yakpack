// Sound effects (sound.ts), with a stand-in for the browser's audio engine: nothing plays before a tap, every sound
// can be played, muting is remembered, and the same sound twice at once plays once. Then the music loops.
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { FakeAudioContext, FakeOfflineAudioContext } from "../test/audio";
import {
  isMuted,
  onsideStep,
  play,
  rightLength,
  setMuted,
  setMusicLevel,
  startMusic,
  stopMusic,
  type LoopName,
  type SoundName,
} from "./sound";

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
  "kickOff",
  "flagUp",
  "onside",
  "drumRoll",
  "fullTime",
  "provedIt",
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
    // A moment of silence plays on every tap, even though the engine started out running (as it often does after a
    // reload): iPhones only switch sound on once something has played during a tap, and one try doesn't always take.
    expect(FakeAudioContext.made.filter((k) => k === "BufferSource")).toHaveLength(1);
    tap();
    expect(FakeAudioContext.made.filter((k) => k === "BufferSource")).toHaveLength(2);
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

  it('gives a better Offside pick a bigger "yes"', () => {
    expect([0, 35, 36, 75, 76, 100].map(onsideStep)).toEqual([0, 0, 1, 1, 2, 2]);
  });
});

describe("music", () => {
  const oscillators = () => FakeAudioContext.made.filter((k) => k === "Oscillator").length;
  /** Let `seconds` of the audio clock go by, with the scheduler checking in as it does. */
  const listen = (seconds: number) => {
    const [ctx] = FakeAudioContext.instances;
    for (let t = 0; t < seconds; t += 0.025) {
      ctx.currentTime += 0.025;
      vi.advanceTimersByTime(25);
    }
  };
  afterEach(() => {
    stopMusic();
    vi.useRealTimers();
  });

  it.each<LoopName>(["musicBox", "sunnyHop"])("plays %s round and round until it's stopped", (name) => {
    vi.useFakeTimers();
    tap();
    startMusic(name);
    // 100 seconds: more than twice round either loop.
    let before = oscillators();
    listen(100);
    expect(oscillators()).toBeGreaterThan(before + 200);
    stopMusic();
    before = oscillators();
    listen(1);
    expect(oscillators()).toBe(before);
  });

  it("plays a recorded track on a loop, pausing while muted, until it's stopped", async () => {
    const files = vi.fn<typeof fetch>(() => Promise.resolve(new Response(new ArrayBuffer(8))));
    vi.stubGlobal("fetch", files);
    try {
      vi.useFakeTimers();
      const players = () => FakeAudioContext.made.filter((k) => k === "BufferSource").length;
      startMusic("barrioBloom");
      // The file is fetched straight away, before the first tap, so it's ready sooner.
      expect(files).toHaveBeenCalledWith("/music/barrio-bloom.m4a");
      tap();
      let before = players();
      listen(0.1);
      await vi.waitFor(() => {
        listen(0.05);
        expect(players()).toBe(before + 1);
      });
      // One player loops the whole track: no more are made while it plays.
      listen(40);
      expect(players()).toBe(before + 1);
      // Muted, it stops; back on, it carries on with a new player.
      setMuted(true);
      listen(1);
      before = players();
      setMuted(false);
      listen(0.1);
      expect(players()).toBe(before + 1);
      stopMusic();
      listen(1);
      expect(players()).toBe(before + 1);
      expect(files).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("waits before the first note when asked", () => {
    vi.useFakeTimers();
    tap();
    const before = oscillators();
    startMusic("musicBox", 0.5);
    listen(0.3);
    expect(oscillators()).toBe(before);
    listen(0.4);
    expect(oscillators()).toBeGreaterThan(before);
  });

  it("turns down and back up without stopping, and stays down after a pause", () => {
    vi.useFakeTimers();
    tap();
    const volume = () => {
      // The loop's output is the first gain made once it starts (each note makes its own after).
      const gains = FakeAudioContext.nodes.slice(from).filter((n) => n.kind === "Gain");
      return gains[0].gain as { value: number; target: number | null };
    };
    let from = FakeAudioContext.nodes.length;
    startMusic("musicBox");
    listen(0.5);
    const usual = volume().value;
    expect(usual).toBeGreaterThan(0);
    setMusicLevel(0.3);
    expect(volume().target).toBeCloseTo(usual * 0.3);
    const before = oscillators();
    listen(1);
    expect(oscillators()).toBeGreaterThan(before);
    // After a pause (muted here), it comes back as quiet as it was.
    setMuted(true);
    listen(0.5);
    from = FakeAudioContext.nodes.length;
    setMuted(false);
    listen(0.5);
    expect(volume().value).toBeCloseTo(usual * 0.3);
    setMusicLevel(1);
    expect(volume().target).toBeCloseTo(usual);
  });

  it("goes quiet while muted or in a background tab, and carries on after", () => {
    vi.useFakeTimers();
    tap();
    startMusic("musicBox");
    setMuted(true);
    let before = oscillators();
    listen(1);
    expect(oscillators()).toBe(before);
    setMuted(false);
    listen(1);
    expect(oscillators()).toBeGreaterThan(before);

    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    before = oscillators();
    listen(1);
    expect(oscillators()).toBe(before);
    hidden.mockRestore();
    listen(1);
    expect(oscillators()).toBeGreaterThan(before);
  });
});

describe("recording ahead of time", () => {
  /** A fresh copy of sound.ts, in a browser that can record sounds ahead of time (nothing recorded yet). */
  const fresh = async () => {
    vi.resetModules();
    vi.stubGlobal("OfflineAudioContext", FakeOfflineAudioContext);
    FakeOfflineAudioContext.recordings = 0;
    const sound = await import("./sound");
    tap();
    return sound;
  };
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("plays a sound note by note the first time, then from its recording", async () => {
    const sound = await fresh();
    await pause();
    let from = FakeAudioContext.made.length;
    sound.play("right", { points: 30 });
    expect(FakeAudioContext.made.slice(from)).toContain("Oscillator");
    expect(FakeOfflineAudioContext.recordings).toBe(1);
    await pause();
    from = FakeAudioContext.made.length;
    sound.play("right", { points: 30 });
    expect(FakeAudioContext.made.slice(from)).toEqual(["Gain", "BufferSource"]);
    // More points sound different: that's a recording of its own.
    await pause();
    sound.play("right", { points: 10 });
    expect(FakeOfflineAudioContext.recordings).toBe(2);
  });

  it("records a right answer once for each way it sounds, so any points play from a recording", async () => {
    const sound = await fresh();
    sound.prepare(["right"]);
    for (let i = 0; i < 20; i++) await Promise.resolve();
    await pause();
    // A note for every 9 points (2 to 6 notes), and a shimmer from 25: 0, 9, 18, 25, 27 and 36 and up.
    expect(FakeOfflineAudioContext.recordings).toBe(6);
    const from = FakeAudioContext.made.length;
    for (const points of [3, 12, 24, 25, 30, 99]) {
      sound.play("right", { points });
      await pause();
    }
    expect(FakeAudioContext.made.slice(from).filter((k) => k === "Oscillator")).toEqual([]);
    expect(FakeOfflineAudioContext.recordings).toBe(6);
  });

  it("records a round's sounds ahead, every step of them, once, so the first play is from a recording", async () => {
    const sound = await fresh();
    sound.prepare(["letter", "word", "notWord"]);
    for (let i = 0; i < 20; i++) await Promise.resolve();
    await pause();
    // 11 letters, words of 3 to 6 letters, and the buzz.
    expect(FakeOfflineAudioContext.recordings).toBe(16);
    sound.prepare(["letter"]);
    await pause();
    expect(FakeOfflineAudioContext.recordings).toBe(16);
    // A 9-letter word sounds like a 6-letter one: the same recording.
    const from = FakeAudioContext.made.length;
    sound.play("word", { step: 9 });
    sound.play("letter", { step: 30 });
    expect(FakeAudioContext.made.slice(from)).toEqual(["Gain", "BufferSource", "Gain", "BufferSource"]);
    expect(FakeOfflineAudioContext.recordings).toBe(16);
  });

  it("keeps the speaker awake with a looping hiss until let go, starting once there's sound", async () => {
    vi.resetModules();
    const sound = await import("./sound");
    const sources = () => FakeAudioContext.nodes.filter((n) => n.kind === "BufferSource" && n.loop === true);
    const before = sources().length;
    const release = sound.keepAwake();
    expect(sources().length).toBe(before);
    tap();
    expect(sources().length).toBe(before + 1);
    // Two holds share the one hiss; it stops when both let go (letting go twice counts once), and the next hold
    // starts a new one.
    const second = sound.keepAwake();
    release();
    release();
    expect(sources().length).toBe(before + 1);
    second();
    sound.keepAwake()();
    expect(sources().length).toBe(before + 2);
  });

  it("records a loop once, takes over from the notes, and carries on from where it was after a pause", async () => {
    vi.useFakeTimers();
    const sound = await fresh();
    const ctx = FakeAudioContext.instances.at(-1)!;
    const count = (kind: string) => FakeAudioContext.made.filter((k) => k === kind).length;
    const listen = async (seconds: number) => {
      for (let t = 0; t < seconds; t += 0.025) {
        ctx.currentTime += 0.025;
        await vi.advanceTimersByTimeAsync(25);
      }
    };
    const players = count("BufferSource");
    sound.startMusic("sunnyHop");
    expect(FakeOfflineAudioContext.recordings).toBe(1);
    await listen(1);
    // One player plays the recording, and no more notes are made.
    expect(count("BufferSource")).toBe(players + 1);
    const notes = count("Oscillator");
    await listen(40);
    expect(count("Oscillator")).toBe(notes);
    expect(count("BufferSource")).toBe(players + 1);
    // Muted, it stops; back on, it carries on with a new player.
    sound.setMuted(true);
    await listen(0.5);
    sound.setMuted(false);
    await listen(0.5);
    expect(count("BufferSource")).toBe(players + 2);
    // Started again later, it's already recorded.
    sound.stopMusic();
    sound.startMusic("sunnyHop");
    expect(FakeOfflineAudioContext.recordings).toBe(1);
    sound.stopMusic();
  });
});
