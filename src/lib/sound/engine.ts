// The page's audio engine: starting it at a tap, muting, letting go of it while the page is hidden, and keeping the speaker
// awake. Only this file sets `ctx`, `master` and `muted`; the others read them.
import { useSyncExternalStore } from "react";

const MUTE_KEY = "games:sound-muted";
const MASTER_VOLUME = 0.55;

export let ctx: AudioContext | null = null;
export let master: GainNode | null = null;

export let muted = readMuted();
const listeners = new Set<() => void>();

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setMuted(value: boolean): void {
  muted = value;
  try {
    localStorage.setItem(MUTE_KEY, value ? "1" : "0");
  } catch {
    // Private windows and the like: the choice just lasts until the page closes.
  }
  changed();
}

/** Tell the sound buttons something changed: the setting, or whether sound can play. */
function changed(): void {
  listeners.forEach((l) => l());
}

/**
 * What the sound button shows: "on", "off" (muted), or "waiting": not muted, but the browser hasn't let the page play
 * sound yet (a reload, or back on the page on an iPhone, until the next tap). The button shows that as off, which is
 * what you hear, and a tap on it brings sound back.
 */
export type SoundState = "on" | "off" | "waiting";

export function soundState(): SoundState {
  if (muted) return "off";
  return ctx?.state === "running" ? "on" : "waiting";
}

/** The sound button's state (see SoundState), kept up to date. */
export function useSoundState(): SoundState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    soundState,
    () => "on",
  );
}

// Sound in a hidden page. On iPhones, a tab whose sound keeps running in the background (the keep-awake hiss, with the
// page playing as media) is moved to big battery-saving buffers, and keeps them when it's back: every sound then comes
// out a second or two late, even after a reload (only a new tab fixes it). So a hidden page lets its sound go
// completely: the engine is closed and the page stops playing as media, and both come back with the page. Except on
// computers, which don't have the problem: there the music plays on (sound effects don't: see play).

/**
 * Whether this is a computer, where a hidden page's music plays on. Phones, tablets and TVs go quiet: you've put the game
 * away. (An iPad says it's a Mac, but one with a touch screen.)
 */
export function isComputer(userAgent: string, touchPoints: number): boolean {
  return /Windows NT|CrOS/.test(userAgent) || (/Macintosh|X11/.test(userAgent) && touchPoints < 2);
}
const playsHidden = typeof navigator !== "undefined" && isComputer(navigator.userAgent, navigator.maxTouchPoints);

/** Whether the page is hidden, and has to be quiet while it is. */
export const hushed = (): boolean => document.hidden && !playsHidden;

/** Whether the engine should be swapped for a new one at the next tap: the phone paused it (a call) after it had played. */
let stale = false;
/** Whether the engine was closed because the page was hidden, so a new one is made when it's back. */
let closedWhileHidden = false;

/** What to stop before the engine closes. The music adds itself here (music.ts), so this file doesn't depend on it. */
const whenRetired: (() => void)[] = [];
export function onRetire(stop: () => void): void {
  whenRetired.push(stop);
}

/** Close the engine (and what plays through it), so a new one can be made. Recordings carry over. */
function retire(): void {
  if (!ctx) return;
  for (const stop of whenRetired) stop();
  if (awakeSound) {
    try {
      awakeSound.stop();
    } catch {
      // Already stopped.
    }
    awakeSound = null;
  }
  const old = ctx;
  ctx = null;
  master = null;
  void old.close().catch(() => {});
  changed();
}

/** Make the audio engine, if this browser has one. */
function makeEngine(): AudioContext | null {
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  const engine = new Ctor();
  ctx = engine;
  let wasRunning = false;
  engine.addEventListener("statechange", () => {
    if (engine !== ctx) return;
    if (engine.state === "running") wasRunning = true;
    else if (wasRunning) stale = true;
    changed();
  });
  master = ctx.createGain();
  master.gain.value = MASTER_VOLUME;
  // A limiter, so a hard hit (or two sounds at once) is loud without distorting.
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.knee.value = 6;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.001;
  limiter.release.value = 0.12;
  // The browser's limiter also turns everything up; this brings it back to where it was.
  const trim = ctx.createGain();
  trim.gain.value = 0.66;
  master.connect(limiter).connect(trim).connect(ctx.destination);
  changed();
  return engine;
}

/** When a tap last found sound waiting (see wokenByTap). */
let wokeAt = -Infinity;

/**
 * Whether the tap going on now is the one that started sound: then the sound button, which hears about the tap after
 * this file does, knows it showed off when it was tapped.
 */
export function wokenByTap(): boolean {
  return performance.now() - wokeAt < 1000;
}

/** Start (or wake) the audio engine. Only works from a tap or key press, so it's called on every one. */
export function unlock(): void {
  if (soundState() === "waiting") wokeAt = performance.now();
  try {
    if (stale) {
      stale = false;
      retire();
    }
    const c = ctx ?? makeEngine();
    if (!c) return;
    // iPhones only switch sound on once something has actually been played during a tap, so every tap plays a moment
    // of silence. Every tap, not just the first: after a reload the engine often says it's running but stays silent,
    // and one try doesn't always take (it's what tapping the sound toggle twice used to fix). Made at the engine's own
    // rate, so it isn't converted first.
    // (Safari refuses if the page is hidden, and the engine closed, before it has started.)
    void c.resume().catch(() => {});
    const silence = c.createBufferSource();
    silence.buffer = c.createBuffer(1, Math.ceil(c.sampleRate / 100), c.sampleRate);
    silence.connect(c.destination);
    silence.start(0);
    syncAwake();
  } catch {
    ctx = null;
  }
}

/**
 * On iPhones, web sounds follow the ringer switch unless the page says it plays media: then they play like a video, at
 * the media volume, even on silent (the game's own speaker button still mutes them). Newer Safari only. "auto" is the
 * usual: what a hidden page goes back to (see above).
 */
function setSession(type: "playback" | "auto"): void {
  try {
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = type;
  } catch {
    // Not supported: the ringer switch decides, as before.
  }
}

if (typeof window !== "undefined") {
  setSession("playback");
  // The end of a tap is what phones count as "the player did something" (the start of one doesn't count on iPhones). The
  // start is tried too: a drag (tracing a word in Dibs) doesn't count as a tap when it ends, and after a reload or a
  // return to the page mid-round, the grid may be all that's touched. Browsers that allow it start sound then.
  for (const type of ["pointerdown", "touchstart", "pointerup", "touchend", "click", "keydown"])
    window.addEventListener(type, unlock, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (playsHidden) return;
      if (ctx) {
        retire();
        closedWhileHidden = true;
      }
      setSession("auto");
      return;
    }
    setSession("playback");
    try {
      if (closedWhileHidden) {
        // Back: a new engine. A browser that allows it (the page was tapped before) starts it now, which a TV, never
        // tapped again, needs; an iPhone waits for the next tap (see unlock).
        closedWhileHidden = false;
        if (makeEngine()) syncAwake();
      }
      if (ctx && ctx.state !== "running") void ctx.resume().catch(() => {});
    } catch {
      ctx = null;
    }
  });
}

// A phone switches its speaker off after a few seconds of silence, and the next sound waits for it to wake (a
// noticeable delay). So while a game needs quick sounds with long gaps between them (a Dibs round on a phone, with the
// music on the TV), an inaudible hiss keeps it on.
let awakeHolds = 0;
let awakeSound: AudioBufferSourceNode | null = null;

/** Keep the speaker awake until the returned function is called. */
export function keepAwake(): () => void {
  awakeHolds++;
  syncAwake();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    awakeHolds--;
    syncAwake();
  };
}

/** Start or stop the hiss to match: on while anything wants it and the engine is up. */
function syncAwake(): void {
  if (awakeHolds > 0 && !awakeSound && ctx) {
    try {
      const hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = hiss.getChannelData(0);
      // About -100 dB: far too quiet to hear, but not the exact silence a phone might notice and switch off for.
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.00001;
      awakeSound = ctx.createBufferSource();
      awakeSound.buffer = hiss;
      awakeSound.loop = true;
      awakeSound.connect(ctx.destination);
      awakeSound.start();
    } catch {
      awakeSound = null;
    }
  } else if (awakeHolds <= 0 && awakeSound) {
    try {
      awakeSound.stop();
      awakeSound.disconnect();
    } catch {
      // Already stopped.
    }
    awakeSound = null;
  }
}
