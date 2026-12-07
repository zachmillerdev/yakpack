// Sound effects for the games, made in the browser with Web Audio: there are no audio files. Every melodic sound
// uses one "wooden" voice (short, dry knocks, like a xylophone); thuds, cracks and whooshes are plain tones and
// filtered noise, and the home run's bat is modelled on a real one. Each sound is timed to the animation it goes with (see the notes on each one).
//
// Browsers only allow sound after the player has tapped or typed something, so nothing plays before that, and a
// sound that can't play is dropped rather than played late.
import { useSyncExternalStore } from "react";
import barrioBloomFile from "./music/barrio-bloom.m4a";

export type SoundName =
  | "join"
  | "start"
  | "next"
  | "tick"
  | "tickLast"
  | "timesUp"
  | "winner"
  | "gameOver"
  // Slice
  | "yourTurn"
  | "right"
  | "heartbreak"
  | "out"
  | "allFound"
  | "roundOver"
  | "skip"
  // Ballpark
  | "lockIn"
  | "batCrack"
  | "strike"
  | "homeRun"
  | "close"
  | "okay"
  | "wayOff"
  // Dibs
  | "letter"
  | "word"
  | "themeWord"
  | "hiddenWord"
  | "alreadyFound"
  | "notWord"
  // Offside
  | "kickOff"
  | "flagUp"
  | "onside"
  | "drumRoll"
  | "fullTime"
  // Betcha
  | "provedIt";

export interface PlayOptions {
  /** 0 to 1. Things that happen to other players are played quieter than your own. */
  volume?: number;
  /** Seconds to wait first, so one sound can follow another. */
  delay?: number;
  /** For "right": the points scored. A bigger slice gets a longer run of notes. */
  points?: number;
  /** For Dibs' "letter": which letter of the word this is (0 for the first), so each one climbs a step higher. For
   * "word" and "themeWord": the word's length, so a longer word gets a longer run. For Offside's "onside": how good
   * the pick was (see onsideStep). */
  step?: number;
}

const MUTE_KEY = "games:sound-muted";
const MASTER_VOLUME = 0.55;
/** Sound effects, turned up (about 4 dB) to stand out over the music. The limiter catches the loudest moments. */
const EFFECTS_VOLUME = 1.6;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
/** The ballpark's echo, one for each audio engine (the page's, and each one sounds are recorded with). */
const reverbs = new WeakMap<BaseAudioContext, ConvolverNode>();
let batSound: AudioBuffer | null = null;
let muted = readMuted();
const listeners = new Set<() => void>();
const lastPlayed = new Map<SoundName, number>();

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function isMuted(): boolean {
  return muted;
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

/** Switch sound on, from a tap on the sound button: unmuted, and started if it was waiting, with a tick to say so. */
export function soundOn(): void {
  setMuted(false);
  unlock();
  const c = ctx;
  if (!c) return;
  if (c.state === "running") return play("tick");
  void c.resume().then(
    () => play("tick"),
    () => {},
  );
}

// Sound in a hidden page. On iPhones, a tab whose sound keeps running in the background (the keep-awake hiss, with the
// page playing as media) is moved to big battery-saving buffers, and keeps them when it's back: every sound then comes
// out a second or two late, even after a reload (only a new tab fixes it). So a hidden page lets its sound go
// completely: the engine is closed and the page stops playing as media, and both come back with the page.

/** Whether the engine should be swapped for a new one at the next tap: the phone paused it (a call) after it had played. */
let stale = false;
/** Whether the engine was closed because the page was hidden, so a new one is made when it's back. */
let closedWhileHidden = false;

/** Close the engine (and what plays through it), so a new one can be made. Recordings carry over. */
function retire(): void {
  if (!ctx) return;
  if (music) silenceMusic(music);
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
 * sound.ts does, knows it showed off when it was tapped.
 */
export function wokenByTap(): boolean {
  return performance.now() - wokeAt < 1000;
}

/** Start (or wake) the audio engine. Only works from a tap or key press, so it's called on every one. */
function unlock(): void {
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
    void c.resume();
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

/**
 * Play a sound effect, unless sound is muted, the browser hasn't allowed it yet, or the page can't be seen: a game in
 * a background tab keeps going (slowly: browsers slow down hidden pages), and its sounds would come out of nowhere.
 */
export function play(name: SoundName, options: PlayOptions = {}): void {
  if (muted || !ctx || !master || document.hidden) return;
  if (ctx.state !== "running") {
    // Paused by the phone (it does that after a call or a switch of apps): ask for it back, and skip this sound.
    void ctx.resume().catch(() => {});
    return;
  }
  // The same sound twice at once (two things noticing the same event) plays once. Not Dibs' letters: a quick drag
  // really does add letters that fast.
  const now = performance.now();
  if (name !== "letter" && now - (lastPlayed.get(name) ?? -1000) < 80) return;
  lastPlayed.set(name, now);
  const out = ctx.createGain();
  out.gain.value = EFFECTS_VOLUME * (options.volume ?? 1);
  out.connect(master);
  const at = ctx.currentTime + (options.delay ?? 0);
  const points = soundPoints(name, options.points ?? 0);
  const step = soundStep(name, options.step ?? 0);
  const key = `${name}:${points}:${step}`;
  const recorded = effects.get(key);
  if (recorded && typeof recorded === "object") {
    const src = ctx.createBufferSource();
    src.buffer = recorded;
    src.connect(out);
    src.start(at);
    return;
  }
  // Not recorded yet: built note by note this time, and recorded for next time.
  SOUNDS[name]({ c: ctx, out, at, points, step });
  if (!recorded) recordEffect(key, name, points, step);
}

// ── Recording ahead of time ──────────────────────────────────────────────
// Building a sound note by note as it plays is real work, and a slow device (a TV's browser) falls behind and
// stutters. So each sound effect and music loop is recorded once, in the background, and played from the recording
// after that: then the browser has next to nothing to do while it plays.

/** The rate sounds are recorded at: plenty for these sounds, and less work than the usual 44,100 or 48,000. */
const RECORD_RATE = 32_000;

/** Record `seconds` of what `draw` plays from time 0, or null if this browser can't. */
function record(seconds: number, draw: (v: Voice) => void): Promise<AudioBuffer> | null {
  const w = window as unknown as {
    OfflineAudioContext?: typeof OfflineAudioContext;
    webkitOfflineAudioContext?: typeof OfflineAudioContext;
  };
  const Ctor = w.OfflineAudioContext ?? w.webkitOfflineAudioContext;
  if (!Ctor) return null;
  try {
    const c = new Ctor(1, Math.ceil(seconds * RECORD_RATE), RECORD_RATE);
    draw({ c, out: c.destination, at: 0, points: 0, step: 0 });
    const done = c.startRendering();
    // (Old Safari hands the recording to an event instead: it plays sounds note by note.)
    return done instanceof Promise ? done : null;
  } catch {
    return null;
  }
}

/** Long enough for any sound effect, echoes and all (each is cut down to its length once it's recorded). */
const EFFECT_SECONDS = 6;
/** Each sound effect's recording, by name, points and step (they change how it sounds). */
const effects = new Map<string, AudioBuffer | "recording" | "failed">();
/** Each recording under way, for prepare to wait on. */
const whenRecorded = new Map<string, Promise<unknown>>();

function recordEffect(key: string, name: SoundName, points: number, step: number): void {
  effects.set(key, "recording");
  const done = record(EFFECT_SECONDS, (v) => SOUNDS[name]({ ...v, points, step }));
  if (!done) return void effects.set(key, "failed");
  const finished = done.then(
    (sound) => effects.set(key, trimmed(sound)),
    () => effects.set(key, "failed"),
  );
  whenRecorded.set(key, finished);
  void finished.finally(() => whenRecorded.delete(key));
}

/**
 * Record sounds now, so the first time each one plays it's already a recording: built note by note during a busy
 * moment, a sound can come out late on a phone. Each step of a stepped sound (Dibs' letters and words) is recorded,
 * one sound after another so the recording doesn't get in the way of anything playing meanwhile.
 */
export function prepare(names: SoundName[]): void {
  const todo = names.flatMap((name) =>
    stepsOf(name).flatMap((step) => pointsOf(name).map((points) => ({ name, step, points, key: `${name}:${points}:${step}` }))),
  );
  let chain: Promise<unknown> = Promise.resolve();
  for (const { name, step, points, key } of todo) {
    chain = chain.then(() => {
      if (effects.has(key)) return;
      recordEffect(key, name, points, step);
      const pending = effects.get(key);
      return pending === "recording" ? whenRecorded.get(key) : undefined;
    });
  }
}

/** Every step a sound can take (most have just the one, 0). */
function stepsOf(name: SoundName): number[] {
  if (name === "letter") return LETTER_SCALE.map((_, i) => i);
  if (name === "onside") return [0, 1, 2];
  if (name === "word" || name === "themeWord") return [3, 4, 5, 6];
  return [0];
}

/** Every points a sound can sound different for: only Slice's right answer (more notes for more points). */
function pointsOf(name: SoundName): number[] {
  if (name !== "right") return [0];
  return [...new Set(Array.from({ length: 101 }, (_, p) => soundPoints(name, p)))];
}

/**
 * The points a sound is recorded under: points that sound the same share one recording (and a sound that doesn't
 * change with points has just the one). A right answer gets a note for every 9 points, up to the scale's top, and a
 * shimmer from 25.
 */
function soundPoints(name: SoundName, points: number): number {
  if (name !== "right") return 0;
  const notes = Math.min(Math.floor(points / 9), RIGHT_SCALE.length - 2);
  return points >= 25 ? Math.max(25, notes * 9) : notes * 9;
}

/** The step a sound is recorded under: steps that sound the same (a 7-letter word and a 6-letter one) share one. */
function soundStep(name: SoundName, step: number): number {
  if (name === "letter") return Math.max(0, Math.min(step, LETTER_SCALE.length - 1));
  if (name === "word" || name === "themeWord") return Math.min(6, Math.max(3, step));
  return step;
}

// ── Keeping the speaker awake ──────────────────────────────────────────────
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

/** The recording without the silence after the sound, so a short sound keeps only a little memory. */
function trimmed(sound: AudioBuffer): AudioBuffer {
  const data = sound.getChannelData(0);
  let end = data.length;
  while (end > 1 && Math.abs(data[end - 1]) < 0.0001) end--;
  if (end > data.length - sound.sampleRate * 0.5) return sound;
  try {
    // (Recorded before the first tap, there's no engine yet to make the buffer with.)
    const short = ctx ? ctx.createBuffer(1, end, sound.sampleRate) : new AudioBuffer({ length: end, sampleRate: sound.sampleRate });
    short.getChannelData(0).set(data.subarray(0, end));
    return short;
  } catch {
    return sound;
  }
}

/** How long the "right" sound runs for a slice worth `points`, so the next sound can wait for it. */
export function rightLength(points: number): number {
  return rightNotes(points).length * RIGHT_STEP + 0.12;
}

// ── Building blocks ──────────────────────────────────────────────────────
interface Voice {
  /** The page's audio engine, or one recording a sound ahead of time (see recordSound). */
  c: BaseAudioContext;
  out: AudioNode;
  /** When the sound starts, in the audio clock's seconds. */
  at: number;
  points: number;
  step: number;
}

interface PartOptions {
  f: number;
  /** Slide to this pitch over the note. */
  to?: number;
  /** Seconds after the sound starts. */
  t?: number;
  d?: number;
  g?: number;
  type?: OscillatorType;
  /** Soften a buzzy tone. */
  lowpass?: number;
}

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);

/** One plain tone with a quick attack and a fading tail. */
function part(v: Voice, { f, to, t = 0, d = 0.15, g = 0.3, type = "sine", lowpass }: PartOptions): void {
  const t0 = v.at + t;
  const osc = v.c.createOscillator();
  const gain = v.c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + d);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(g * (type === "sawtooth" ? 0.4 : 1), t0 + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  if (lowpass) {
    const filter = v.c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = lowpass;
    osc.connect(filter).connect(gain);
  } else osc.connect(gain);
  gain.connect(v.out);
  osc.start(t0);
  osc.stop(t0 + d + 0.03);
}

/** The wooden voice: a short knock at the note's pitch, plus two higher, shorter tones that give it its "wood". */
const WOOD = [
  { m: 1, g: 1, d: 0.6 },
  { m: 2.4, g: 0.35, d: 0.25 },
  { m: 5.8, g: 0.15, d: 0.1 },
];
function wood(v: Voice, { f, to, t = 0, d = 0.15, g = 0.3 }: PartOptions): void {
  for (const p of WOOD) part(v, { f: f * p.m, to: to ? to * p.m : undefined, t, d: Math.max(0.03, d * p.d), g: g * p.g });
}
/** Wooden notes (MIDI numbers) one after another. */
function run(v: Voice, notes: number[], step: number, d: number, g = 0.3, t = 0): void {
  notes.forEach((n, i) => wood(v, { f: midi(n), t: t + i * step, d, g }));
}

/** A held, organ-like note (for the ballpark organ). */
function organ(v: Voice, f: number, t: number, d: number, g: number): void {
  const t0 = v.at + t;
  for (const [m, level] of [
    [1, 1],
    [2, 0.5],
    [3, 0.25],
    [4, 0.12],
  ]) {
    const osc = v.c.createOscillator();
    const gain = v.c.createGain();
    osc.frequency.value = f * m;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(g * level, t0 + 0.015);
    gain.gain.setValueAtTime(g * level, t0 + Math.max(0.02, d - 0.05));
    gain.gain.linearRampToValueAtTime(0.0001, t0 + d);
    osc.connect(gain).connect(v.out);
    osc.start(t0);
    osc.stop(t0 + d + 0.03);
  }
}

interface NoiseOptions {
  t?: number;
  d?: number;
  g?: number;
  freq?: number;
  /** Sweep the filter to this frequency. */
  to?: number;
  q?: number;
  kind?: BiquadFilterType;
  /** Seconds to swell up to full volume (a crowd) instead of starting at full volume (a crack). */
  swell?: number;
}

/** Filtered noise: cracks, whooshes, a crowd. */
function noise(v: Voice, { t = 0, d = 0.1, g = 0.3, freq = 2000, to, q = 1, kind = "bandpass", swell }: NoiseOptions): void {
  const t0 = v.at + t;
  const length = Math.max(1, Math.floor(v.c.sampleRate * d));
  const buffer = v.c.createBuffer(1, length, v.c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const src = v.c.createBufferSource();
  src.buffer = buffer;
  const filter = v.c.createBiquadFilter();
  filter.type = kind;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(freq, t0);
  if (to) filter.frequency.exponentialRampToValueAtTime(to, t0 + d);
  const gain = v.c.createGain();
  if (swell) {
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(g, t0 + swell);
    gain.gain.setValueAtTime(g, t0 + Math.max(swell, d * 0.55));
  } else gain.gain.setValueAtTime(g, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  src.connect(filter).connect(gain).connect(v.out);
  src.start(t0);
}

/**
 * A wooden bat hitting a ball, built the way the real sound is made: the ball is on the bat for about a thousandth
 * of a second (a click), and that sets the bat ringing at dozens of pitches at once, each dying away within a few
 * hundredths of a second. None of them slide in pitch (that sounds cartoonish). This is a big swing: the pitches
 * are lower and ring longer than a standard bat's (PITCH, RING).
 */
function bat(c: BaseAudioContext): AudioBuffer {
  if (batSound) return batSound;
  const PITCH = 0.74;
  const RING = 1.35;
  const sr = c.sampleRate;
  const length = Math.floor(sr * 0.35);
  const buffer = c.createBuffer(1, length, sr);
  const d = buffer.getChannelData(0);
  // Always the same "random" numbers, so the bat sounds the same every time.
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // The bat's main ringing pitches: [Hz, loudness, seconds to die away]...
  const modes = [
    [175, 0.55, 0.045],
    [560, 0.75, 0.03],
    [1180, 1, 0.022],
    [1750, 0.7, 0.016],
    [2600, 0.5, 0.01],
    [3900, 0.3, 0.006],
  ];
  // ...plus a cloud of faint ones, which is what makes it sound like wood.
  for (let i = 0; i < 34; i++) modes.push([700 + random() * 4300, 0.1 + random() * 0.22, 0.004 + random() * 0.012]);
  for (const [f, amp, tau] of modes) {
    const decay = sr * tau * RING;
    const phase = random() * Math.PI * 2;
    const w = (2 * Math.PI * f * PITCH) / sr;
    const n = Math.min(length, Math.floor(decay * 8));
    for (let i = 0; i < n; i++) d[i] += amp * Math.sin(w * i + phase) * Math.exp(-i / decay);
  }
  // The moment of contact: a burst of bright noise lasting a couple of thousandths of a second.
  let last = 0;
  for (let i = 0; i < Math.floor(sr * 0.012); i++) {
    const x = random() * 2 - 1;
    d[i] += (x - last * 0.6) * 2.4 * Math.exp(-i / (sr * 0.0016));
    last = x;
  }
  // A low thump from the weight of the swing.
  for (let i = 0; i < Math.floor(sr * 0.2); i++) d[i] += 0.5 * Math.sin((2 * Math.PI * 95 * PITCH * i) / sr) * Math.exp(-i / (sr * 0.035));
  let peak = 0;
  for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(d[i]));
  for (let i = 0; i < length; i++) d[i] = (d[i] / peak) * 0.95;
  return (batSound = buffer);
}

/** The ballpark's echo: a second and a half of fading noise, used as the "room" a sound rings out in. */
function stadium(c: BaseAudioContext): ConvolverNode {
  let reverb = reverbs.get(c);
  if (reverb) return reverb;
  const length = Math.floor(c.sampleRate * 1.6);
  const impulse = c.createBuffer(2, length, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3.2;
  }
  reverb = c.createConvolver();
  reverb.buffer = impulse;
  const wet = c.createGain();
  wet.gain.value = 0.35;
  reverb.connect(wet).connect(c === ctx ? master! : c.destination);
  reverbs.set(c, reverb);
  return reverb;
}

/** The bat, at time `t`. `echo`: ringing out across the ballpark. `lowpass`: duller, as a far-off reflection is. */
function hit(v: Voice, { t = 0, g = 1, echo = false, lowpass }: { t?: number; g?: number; echo?: boolean; lowpass?: number }): void {
  const src = v.c.createBufferSource();
  src.buffer = bat(v.c);
  const gain = v.c.createGain();
  gain.gain.value = g;
  if (lowpass) {
    const filter = v.c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = lowpass;
    src.connect(filter).connect(gain);
  } else src.connect(gain);
  gain.connect(v.out);
  if (echo) gain.connect(stadium(v.c));
  src.start(v.at + t);
}

/**
 * A referee's pea whistle: a high tone warbled fast by the pea rattling inside (about 30 times a second), which also
 * flutters its loudness, with a breathy edge. `d`: how long the blast is held.
 */
function whistle(v: Voice, { t = 0, d = 0.3, g = 0.22 }: { t?: number; d?: number; g?: number }): void {
  const f = 2950;
  const t0 = v.at + t;
  const osc = v.c.createOscillator();
  osc.type = "triangle";
  osc.frequency.value = f;
  const pea = v.c.createOscillator();
  pea.frequency.value = 31;
  const warble = v.c.createGain();
  warble.gain.value = 170;
  pea.connect(warble).connect(osc.frequency);
  const flutter = v.c.createGain();
  flutter.gain.value = 0.25;
  const amp = v.c.createGain();
  amp.gain.value = 0.75;
  pea.connect(flutter).connect(amp.gain);
  const env = v.c.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(g, t0 + 0.02);
  env.gain.setValueAtTime(g, t0 + Math.max(0.03, d - 0.04));
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  const soften = v.c.createBiquadFilter();
  soften.type = "lowpass";
  soften.frequency.value = 5200;
  osc.connect(amp).connect(soften).connect(env).connect(v.out);
  osc.start(t0);
  pea.start(t0);
  osc.stop(t0 + d + 0.05);
  pea.stop(t0 + d + 0.05);
  noise(v, { t, d, g: g * 0.35, freq: f, q: 6, swell: 0.02 });
}

/** A crowd cheering: wide noise around voices' range, swelling in, with a hiss of hands on top. */
function crowd(v: Voice, { t = 0, d = 1.2, g = 0.3, swell = 0.25 }: { t?: number; d?: number; g?: number; swell?: number }): void {
  noise(v, { t, d, g, freq: 900, q: 0.6, swell });
  noise(v, { t: t + 0.05, d: d * 0.9, g: g * 0.3, freq: 2800, kind: "highpass", swell: swell * 1.2 });
}

/** A snare roll: a tap every 28ms for `d` seconds, getting louder. */
function roll(v: Voice, { t = 0, d = 0.6, g = 0.32 }: { t?: number; d?: number; g?: number }): void {
  const taps = Math.floor(d / 0.028);
  for (let i = 0; i < taps; i++) {
    const level = g * (0.35 + (0.65 * i) / taps);
    noise(v, { t: t + i * 0.028, d: 0.04, g: level, freq: 3500, kind: "highpass" });
    part(v, { f: 200, t: t + i * 0.028, d: 0.03, g: level * 0.3 });
  }
}

/** Offside's "onside" call for a pick worth `points` (out of 100): 0 for a so-so pick, 1 for a good one, 2 for a great one. */
export function onsideStep(points: number): number {
  return points > 75 ? 2 : points > 35 ? 1 : 0;
}

/** A sharp crack: a heart breaking. */
function crack(v: Voice, t = 0, g = 0.5): void {
  noise(v, { t, d: 0.07, g, freq: 3500, kind: "highpass" });
  noise(v, { t: t + 0.05, d: 0.12, g: g * 0.5, freq: 1200, q: 2 });
}

/** Dibs: each letter of a word one step up this scale (pentatonic, so a long word never hits a wrong note). */
const LETTER_SCALE = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84];
/** Dibs: a found word's run of notes, 3 for a 3-letter word up to 6 for 6 letters or more. */
const wordNotes = (length: number) => [72, 76, 79, 84, 88, 91].slice(0, Math.min(6, Math.max(3, length)));

const RIGHT_STEP = 0.07;
const RIGHT_SCALE = [72, 76, 79, 84, 88, 91];
const rightNotes = (points: number) => RIGHT_SCALE.slice(0, Math.min(RIGHT_SCALE.length, 2 + Math.floor(points / 9)));

// ── The sounds ───────────────────────────────────────────────────────────
const SOUNDS: Record<SoundName, (v: Voice) => void> = {
  // Both games
  /** Someone joins the lobby: a small pop. */
  join: (v) => part(v, { f: 320, to: 640, d: 0.1, g: 0.3 }),
  /** The game starts. */
  start: (v) => run(v, [72, 76, 79, 84], 0.085, 0.16),
  /** On to the next question or category: a swish and a knock. */
  next: (v) => {
    noise(v, { d: 0.16, g: 0.55, freq: 800, to: 2600, q: 1.2 });
    wood(v, { f: midi(79), t: 0.14, d: 0.12, g: 0.24 });
  },
  /** One per second while the timer is red. */
  tick: (v) => part(v, { f: 880, d: 0.05, g: 0.32 }),
  /** The last second: a double tick. */
  tickLast: (v) => {
    part(v, { f: 1175, d: 0.05, g: 0.36 });
    part(v, { f: 1175, t: 0.11, d: 0.05, g: 0.36 });
  },
  /** Out of time: a low buzz. */
  timesUp: (v) => {
    part(v, { f: 196, to: 130, d: 0.45, g: 0.9, type: "sawtooth", lowpass: 1100 });
    part(v, { f: 147, to: 98, d: 0.45, g: 0.75, type: "sawtooth", lowpass: 1100 });
  },
  /** You won. Three pickup notes, then the chord lands as the medal does (about 0.4s in). */
  winner: (v) => {
    run(v, [67, 72, 76], 0.11, 0.14);
    for (const n of [72, 76, 79, 84]) wood(v, { f: midi(n), t: 0.36, d: 0.8, g: 0.2 });
    noise(v, { t: 0.36, d: 0.6, g: 0.12, freq: 7000, kind: "highpass" });
    run(v, [88, 91, 96], 0.07, 0.25, 0.14, 0.5);
  },
  /** The game's over and someone else won: a short sign-off. */
  gameOver: (v) => run(v, [72, 67, 72], 0.12, 0.2, 0.26),

  // Slice
  yourTurn: (v) => run(v, [76, 81], 0.1, 0.16),
  /** A right answer: the notes climb as the slice pops into the pie (0.45s). The bigger the slice, the longer the climb. */
  right: (v) => {
    const notes = rightNotes(v.points);
    run(v, notes, RIGHT_STEP, 0.2);
    if (v.points >= 25) noise(v, { t: notes.length * RIGHT_STEP, d: 0.35, g: 0.08, freq: 8000, kind: "highpass" });
  },
  /** A life lost: the big heart cracks straight away, then its halves fall for about 0.9s. */
  heartbreak: (v) => {
    part(v, { f: 185, to: 80, d: 0.25, g: 0.35 });
    crack(v);
    wood(v, { f: 494, to: 233, t: 0.08, d: 1.3, g: 0.3 });
    wood(v, { f: 370, to: 175, t: 0.14, d: 1.3, g: 0.24 });
  },
  /** The last life lost: the same crack, then a sad walk down that ends as the heart clears (about 1.1s). */
  out: (v) => {
    part(v, { f: 185, to: 80, d: 0.25, g: 0.35 });
    crack(v);
    [67, 66, 65].forEach((n, i) => wood(v, { f: midi(n), to: midi(n) * 0.97, t: 0.1 + i * 0.17, d: 0.3, g: 0.3 }));
    wood(v, { f: midi(64), to: midi(60), t: 0.61, d: 1, g: 0.32 });
  },
  /** Every slice found: a sparkle up and a chord, as the green banner pops in. */
  allFound: (v) => {
    run(v, [84, 88, 91, 96], 0.06, 0.22, 0.22);
    for (const n of [72, 79, 84]) wood(v, { f: midi(n), t: 0.26, d: 0.9, g: 0.2 });
    noise(v, { t: 0.26, d: 0.4, g: 0.08, freq: 8000, kind: "highpass" });
  },
  /** The category ended with answers left: two notes down, as the red banner pops in. */
  roundOver: (v) => {
    wood(v, { f: midi(67), d: 0.3, g: 0.28 });
    wood(v, { f: midi(64), t: 0.16, d: 0.5, g: 0.28 });
  },
  /** The host skipped the category: a whoosh. */
  skip: (v) => noise(v, { d: 0.3, g: 0.9, freq: 500, to: 3500, q: 1.2 }),

  // Ballpark
  /** Your guess is locked in: a thunk. */
  lockIn: (v) => {
    noise(v, { d: 0.02, g: 0.3, freq: 3000, kind: "highpass" });
    part(v, { f: 233, to: 117, d: 0.1, g: 0.4 });
  },
  /**
   * The ball leaving the bat, as your at-bat's ball takes off (AtBatField.tsx): it rings out across the ballpark and
   * bounces back off the far side twice.
   */
  batCrack: (v) => {
    hit(v, { g: 1.25, echo: true });
    hit(v, { t: 0.19, g: 0.28, lowpass: 2000 });
    hit(v, { t: 0.37, g: 0.11, lowpass: 1300 });
  },
  /** A strikeout: the pitch whooshes past and pops into the catcher's mitt as the ball reaches it (0.45s in). */
  strike: (v) => {
    noise(v, { d: 0.42, g: 0.22, freq: 500, to: 2400, q: 1.4, swell: 0.3 });
    noise(v, { t: 0.43, d: 0.05, g: 0.9, freq: 900, q: 0.8 });
    part(v, { f: 140, to: 70, t: 0.43, d: 0.12, g: 0.7 });
  },
  /**
   * 100 points: a home run, once the ball has cleared the fence (the bat's crack plays as it's hit). The crowd roars
   * while the confetti flies (2.2s), and the ballpark organ plays a run up to a held chord.
   */
  homeRun: (v) => {
    // The crowd.
    noise(v, { d: 2.3, g: 0.34, freq: 1100, q: 0.5, swell: 0.4 });
    noise(v, { t: 0.08, d: 2.1, g: 0.1, freq: 3200, kind: "highpass", swell: 0.45 });
    // The organ.
    [72, 76, 79].forEach((n, i) => organ(v, midi(n), 0.2 + i * 0.11, 0.1, 0.1));
    for (const [n, g] of [
      [84, 0.11],
      [79, 0.07],
      [76, 0.07],
    ])
      organ(v, midi(n), 0.53, 0.7, g);
  },
  /** A close guess (80 points or more). */
  close: (v) => run(v, [72, 79], 0.1, 0.22),
  /** A middling guess. */
  okay: (v) => wood(v, { f: midi(69), d: 0.3, g: 0.26 }),

  // Dibs
  /** A letter added to the word being traced: a knock one step higher than the last. */
  letter: (v) => wood(v, { f: midi(LETTER_SCALE[Math.min(v.step, LETTER_SCALE.length - 1)]), d: 0.12, g: 0.22 }),
  /** A new word: a quick run of notes up, longer for a longer word. */
  word: (v) => run(v, wordNotes(v.step), 0.06, 0.2, 0.28),
  /** A theme word: the same run, then a bright two-note bell chime and a shimmer, so it stands out from a plain word. */
  themeWord: (v) => {
    const notes = wordNotes(v.step);
    run(v, notes, 0.06, 0.2, 0.28);
    const t = notes.length * 0.06 + 0.03;
    for (const [i, n] of [84, 91].entries()) {
      part(v, { f: midi(n), t: t + i * 0.09, d: 0.6, g: 0.22 });
      part(v, { f: midi(n) * 2.76, t: t + i * 0.09, d: 0.3, g: 0.06 }); // a bell's bright overtone
    }
    noise(v, { t, d: 0.35, g: 0.07, freq: 8000, kind: "highpass" });
  },
  /** The hidden word: a short fanfare. */
  hiddenWord: (v) => {
    run(v, [72, 76, 79], 0.08, 0.2, 0.28);
    run(v, [84, 84], 0.12, 0.25, 0.3, 0.26);
    run(v, [88, 91, 96], 0.07, 0.45, 0.3, 0.55);
  },
  /** Already found (by you, or someone else first): two dull knocks, "nope-nope". */
  alreadyFound: (v) => {
    wood(v, { f: midi(55), d: 0.12, g: 0.3 });
    wood(v, { f: midi(55), t: 0.11, d: 0.14, g: 0.26 });
  },
  /** Not a word: a short, soft buzz, with the red shake. */
  notWord: (v) => part(v, { f: 110, d: 0.22, g: 0.35, type: "sawtooth", lowpass: 900 }),
  /** Way off: a slide-whistle drop. */
  wayOff: (v) => part(v, { f: 880, to: 196, d: 0.75, g: 0.34 }),

  // Offside (on the TV)
  /** The game starts: the referee's one long blast. */
  kickOff: (v) => whistle(v, { d: 0.75 }),
  /** A pick called offside: two sharp blasts (the flag's up), then a low thud. */
  flagUp: (v) => {
    whistle(v, { d: 0.13 });
    whistle(v, { t: 0.2, d: 0.13 });
    part(v, { f: 140, to: 70, t: 0.42, d: 0.22, g: 0.55 });
    noise(v, { t: 0.42, d: 0.08, g: 0.25, freq: 700, q: 0.8 });
  },
  /** A pick called onside: the flag stays down (a soft flick), then a bright "yes", higher and longer for a better pick. */
  onside: (v) => {
    noise(v, { d: 0.12, g: 0.4, freq: 900, to: 3000, q: 0.7 });
    run(
      v,
      [
        [74, 79],
        [76, 81],
        [79, 84, 88],
      ][Math.min(2, v.step)],
      0.09,
      0.3,
      0.26,
      0.1,
    );
  },
  /** The best answer: a quick snare roll, then a thump and a chord as it shows (0.68s in). */
  drumRoll: (v) => {
    roll(v, { d: 0.65 });
    part(v, { f: 90, to: 45, t: 0.68, d: 0.25, g: 0.75 });
    noise(v, { t: 0.68, d: 0.5, g: 0.1, freq: 7000, kind: "highpass" });
    for (const n of [72, 76, 79, 84]) wood(v, { f: midi(n), t: 0.68, d: 0.9, g: 0.2 });
  },
  /** Full time: short, short, long, then the winner's chord and a cheer as the long blast ends (1.15s in). */
  fullTime: (v) => {
    whistle(v, { d: 0.16 });
    whistle(v, { t: 0.26, d: 0.16 });
    whistle(v, { t: 0.52, d: 0.6 });
    const after = { ...v, at: v.at + 1.15 };
    SOUNDS.winner(after);
    crowd(after, { t: 0.3, d: 1.6, g: 0.22, swell: 0.3 });
  },

  // Betcha
  /** Proved it: the rubber stamp thuds onto the paper as it lands (0.45s in), then a bright bell chord rings out. */
  provedIt: (v) => {
    part(v, { f: 150, to: 60, t: 0.45, d: 0.18, g: 0.4 });
    noise(v, { t: 0.45, d: 0.06, g: 0.28, freq: 1200, q: 0.7 });
    [76, 79, 84].forEach((n, i) => ding(v, midi(n), 0.51 + i * 0.03));
  },
};

/** A ringing bell (Betcha's "Proved it"): a few out-of-tune overtones, the higher ones dying sooner. */
function ding(v: Voice, f: number, t: number, d = 1.3, g = 0.08): void {
  for (const [m, level, len] of [
    [1, 1, 1],
    [2.76, 0.4, 0.5],
    [5.4, 0.2, 0.25],
    [8.9, 0.08, 0.12],
  ])
    part(v, { f: f * m, t, d: d * len, g: g * level });
}

// ── Music ────────────────────────────────────────────────────────────────
// Background loops, written in the same voices as the sound effects and in C major, so the effects (which are in C
// too) land in tune on top. The loops sit mostly below the effects' notes, which start an octave above middle C, so
// the two don't blur. Notes are scheduled a moment ahead, a 16th at a time, so the beat stays steady when the page is busy.
// There are recorded tracks too (TRACKS, in src/lib/music), played as they are.

export type LoopName = "musicBox" | "sunnyHop" | TrackName;
export type TrackName = "barrioBloom";

interface Loop {
  bpm: number;
  bars: number;
  /** How loud, as a share of MUSIC_VOLUME: notes are quieter than a recorded track, so loops are turned up to match. */
  volume: number;
  /** Play what falls on 16th note `s` (0 to 15) of bar `bar`, at `v.at`. */
  step: (v: Voice, bar: number, s: number) => void;
}

/** A soft, round bass note: a muted triangle with a sine under it. */
function bass(v: Voice, n: number, d: number, g: number): void {
  part(v, { f: midi(n), d, g, type: "triangle", lowpass: 700 });
  part(v, { f: midi(n), d: d * 0.8, g: g * 0.5 });
}
/** A small bell: a sine with a bell's bright overtone. */
function bell(v: Voice, n: number, d: number, g: number): void {
  part(v, { f: midi(n), d, g });
  part(v, { f: midi(n) * 2.76, d: d * 0.5, g: g * 0.27 });
}
const shaker = (v: Voice, g = 0.03) => noise(v, { d: 0.05, g, freq: 6000, q: 1.4 });

/** Notes by bar, then by 16th: `{ 4: { 0: 67 } }` is a G on the first 16th of bar 4. */
type Tune = Partial<Record<number, Partial<Record<number, number>>>>;

/** C, Am, F, G, from G below middle C. */
const CHORDS = [
  [55, 60, 64, 67],
  [57, 60, 64, 69],
  [57, 60, 65, 69],
  [55, 59, 62, 67],
];
/** The order a chord's notes are played in, an 8th at a time. */
const ARPEGGIO = [0, 2, 1, 3, 2, 1, 3, 2];

interface Layers {
  /** The chord's notes on chimes: a note a beat, or one every 8th. */
  chimes?: "slow" | "fast";
  /** The chord's notes on woodblocks, an 8th at a time. */
  wood?: boolean;
  /** One long note a bar, or a bouncing line. */
  bass?: "held" | "walking";
  shaker?: boolean;
  kick?: boolean;
  clap?: boolean;
  tune?: ["wood" | "chimes", keyof typeof MUSIC_BOX_TUNES];
}

/** A tune, one bar per chord (the lift is one bar, to lead back round). Notes by 16th. */
const MUSIC_BOX_TUNES: Record<"main" | "answer" | "lift", Partial<Record<number, number>>[]> = {
  main: [
    { 0: 67, 4: 72, 6: 71, 8: 67 },
    { 0: 69, 6: 67, 8: 64 },
    { 0: 65, 4: 69, 6: 72, 10: 69 },
    { 0: 67, 4: 71, 8: 74, 12: 71 },
  ],
  answer: [
    { 0: 72, 4: 74, 6: 76, 8: 72 },
    { 0: 76, 4: 72, 8: 69 },
    { 0: 69, 2: 72, 4: 77, 8: 76, 12: 72 },
    { 0: 74, 4: 71, 8: 67 },
  ],
  lift: [{ 0: 67, 4: 71, 8: 74, 10: 72, 12: 71, 14: 74 }],
};

const bars = (count: number, layers: Layers): Layers[] => Array.from({ length: count }, () => layers);
/** What plays in each bar of the music box. Everything plays at once for 4 bars only (16 to 19). */
const MUSIC_BOX: Layers[] = [
  ...bars(4, { chimes: "slow" }),
  ...bars(4, { chimes: "fast", bass: "held" }),
  ...bars(4, { chimes: "fast", bass: "walking", shaker: true, tune: ["wood", "main"] }),
  ...bars(4, { chimes: "fast", bass: "walking", shaker: true, kick: true, tune: ["wood", "answer"] }),
  ...bars(3, { chimes: "slow", wood: true, bass: "walking", shaker: true, kick: true, clap: true, tune: ["chimes", "main"] }),
  { wood: true, bass: "walking", shaker: true, kick: true, clap: true, tune: ["chimes", "lift"] },
  ...bars(2, { chimes: "fast", bass: "held" }),
  ...bars(2, { chimes: "slow" }),
];

const LOOPS: Record<Exclude<LoopName, TrackName>, Loop> = {
  /**
   * Dibs, during a round: a music box. Chimes play the chords' notes (C, Am, F, G) and the rest comes in slowly, a
   * layer at a time: the bass, then a woodblock tune, then a soft kick, then claps for 4 bars, and back down to the
   * chimes alone. 24 bars, about 44 seconds. MUSIC_BOX says what plays in each bar.
   */
  musicBox: {
    bpm: 130,
    bars: MUSIC_BOX.length,
    volume: 2.5,
    step(v, bar, s) {
      const layers = MUSIC_BOX[bar];
      const c = bar % 4;
      const chord = CHORDS[c];
      const root = [48, 45, 41, 43][c];
      // The chimes and woodblocks step back while a tune plays.
      const quiet = !!layers.tune;
      if (layers.chimes === "slow" && s % 4 === 0) bell(v, chord[[0, 2, 1, 3][s / 4]] + 12, 0.7, 0.055);
      if (layers.chimes === "fast" && s % 2 === 0) bell(v, chord[ARPEGGIO[s / 2]] + 12, 0.5, quiet ? 0.035 : 0.05);
      if (layers.wood && s % 2 === 0) wood(v, { f: midi(chord[ARPEGGIO[s / 2]]), d: 0.14, g: 0.09 });
      if (layers.bass === "held" && s === 0) bass(v, root, 0.7, 0.26);
      if (layers.bass === "walking") {
        if (s === 0 || s === 8) bass(v, root, 0.32, 0.3);
        if (s === 14) bass(v, root + 7, 0.16, 0.2);
      }
      if (layers.shaker && s % 4 === 2) shaker(v);
      if (layers.kick && (s === 0 || s === 8)) part(v, { f: 120, to: 45, d: 0.2, g: 0.32 });
      if (layers.clap && (s === 4 || s === 12)) noise(v, { d: 0.08, g: 0.06, freq: 1500, q: 0.8 });
      if (layers.tune) {
        const [voice, phrase] = layers.tune;
        const note = MUSIC_BOX_TUNES[phrase][phrase === "lift" ? 0 : c][s];
        if (note) {
          if (voice === "chimes") bell(v, note, 0.55, 0.13);
          else wood(v, { f: midi(note), d: 0.28, g: 0.2 });
        }
      }
    },
  },
  /** Slice, on a TV (Tv.tsx), in the lobby and while turns are played: island bells in a 3-3-2 rhythm over C, F, C, G, with a sing-along tune.
   *  30 seconds: chimes alone, then the bass, then the shaker, then everything with the tune, twice round. */
  sunnyHop: {
    bpm: 128,
    bars: 16,
    volume: 3,
    step(v, bar, s) {
      const c = bar % 4;
      const chord = [
        [60, 64, 67],
        [60, 65, 69],
        [60, 64, 67],
        [59, 62, 67],
      ][c];
      const root = [48, 41, 48, 43][c];
      const hit = [0, 3, 6, 8, 11, 14].indexOf(s);
      if (hit >= 0) {
        bell(v, chord[hit % 2 ? 2 : 1], 0.3, 0.06);
        bell(v, chord[0], 0.3, 0.04);
      }
      if (bar >= 2) {
        if (s === 0 || s === 8) bass(v, root, 0.3, 0.3);
        if (s === 6 || s === 14) bass(v, root + 7, 0.2, 0.2);
      }
      if (bar >= 5) shaker(v, hit >= 0 ? 0.03 : 0.012);
      // A run up into the tune.
      if (bar === 7 && s >= 12) bell(v, [67, 69, 71, 74][s - 12], 0.2, 0.08);
      const note = bar >= 8 ? SUNNY_TUNE[c]?.[s] : undefined;
      if (note) bell(v, note, 0.45, 0.13);
    },
  },
};

const SUNNY_TUNE: Tune = {
  0: { 0: 67, 3: 69, 6: 67, 8: 64 },
  1: { 0: 65, 3: 69, 6: 72, 8: 69 },
  2: { 0: 67, 3: 64, 6: 60, 8: 64 },
  3: { 0: 62, 3: 67, 6: 71, 8: 74 },
};

/** A recorded loop, in src/lib/music. The build names each file after its contents, so browsers keep it for a year. */
interface Track {
  src: string;
  /** How long one time round is, in seconds. */
  seconds: number;
  volume: number;
}

const TRACKS: Record<TrackName, Track> = {
  /** Her name, in the Daily roll call and Name them all: a chill Afro-pop sway (kalimba, marimba, nylon guitar). 64 beats at 118 BPM. */
  barrioBloom: { src: barrioBloomFile, seconds: (64 * 60) / 118, volume: 0.65 },
};

/** Each track's file (fetched as soon as it's asked for, before the first tap), then the sound decoded from it. */
const trackFiles = new Map<string, Promise<ArrayBuffer>>();
const trackSounds = new Map<string, AudioBuffer | "decoding" | "failed">();

function fetchTrack(track: Track): void {
  if (trackFiles.has(track.src)) return;
  const file = fetch(track.src).then((r) => {
    if (!r.ok) throw new Error(`${track.src}: ${r.status}`);
    return r.arrayBuffer();
  });
  file.catch(() => trackFiles.delete(track.src)); // Try again next time.
  trackFiles.set(track.src, file);
}

/** The track's sound once it's ready to play (starting it on its way if not). */
function trackSound(c: AudioContext, track: Track): AudioBuffer | null {
  const sound = trackSounds.get(track.src);
  if (typeof sound === "object") return sound;
  if (!sound) {
    fetchTrack(track);
    trackSounds.set(track.src, "decoding");
    trackFiles
      .get(track.src)!
      .then((file) => c.decodeAudioData(file))
      .then(
        (buffer) => trackSounds.set(track.src, buffer),
        () => trackSounds.set(track.src, "failed"),
      );
  }
  return null;
}

const MUSIC_VOLUME = 0.7;

/** How loud the music plays now: a loop's own volume (a track has its own, in its player), turned down by setMusicLevel. */
function musicVolume(playing: Playing): number {
  return MUSIC_VOLUME * playing.level * ("src" in playing.loop ? 1 : playing.loop.volume);
}
/** How far ahead notes are scheduled, in seconds. */
const LOOKAHEAD = 0.12;

interface Playing {
  name: LoopName;
  loop: Loop | Track;
  /** How long one time round is, in seconds. */
  seconds: number;
  /** Whether a loop is playing from its recording (see recordLoop), rather than note by note. */
  recorded: boolean;
  /** A track's player, while it plays. */
  source: AudioBufferSourceNode | null;
  /** Where a track is up to, in seconds into the loop (kept while it's paused). */
  at: number;
  /** When the track's player would have started from the top, in the audio clock's seconds. */
  startedAt: number;
  /** The next 16th to schedule, counted from the start. */
  step: number;
  /** When it plays, in the audio clock's seconds (0: not yet worked out). */
  next: number;
  /** Seconds to wait before the first note. */
  delay: number;
  out: GainNode | null;
  /** How loud, as a share of MUSIC_VOLUME (see setMusicLevel). */
  level: number;
  timer: ReturnType<typeof setInterval>;
}
let music: Playing | null = null;

/**
 * Start downloading a track's file now, so it's ready by the time its music starts (a page with a "Ready?" screen calls
 * this when it opens). Loops made in the browser need nothing.
 */
export function preloadMusic(name: TrackName): void {
  fetchTrack(TRACKS[name]);
}

/**
 * Start a loop (stopping any other), after `delay` seconds. It keeps going until stopMusic. Like the sound effects, it
 * waits for the player's first tap, and goes quiet while sound is muted or the page is in a background tab.
 */
export function startMusic(name: LoopName, delay = 0): void {
  stopMusic();
  const loop = name in TRACKS ? TRACKS[name as TrackName] : LOOPS[name as Exclude<LoopName, TrackName>];
  if ("src" in loop) fetchTrack(loop);
  else if (!loops.has(name)) recordLoop(name, loop);
  const playing: Playing = {
    name,
    loop,
    seconds: "src" in loop ? loop.seconds : loopSeconds(loop),
    recorded: false,
    source: null,
    at: 0,
    startedAt: 0,
    step: 0,
    next: 0,
    delay,
    out: null,
    level: 1,
    timer: setInterval(() => scheduleMusic(playing), 25),
  };
  music = playing;
  scheduleMusic(playing);
}

/**
 * Turn the loop that's playing down (or back up), without stopping it: `level` is a share of its usual volume, so 1 is
 * as loud as usual. Something to listen to, like Dibs' reveal of the words, can have the music quieter under it.
 */
export function setMusicLevel(level: number): void {
  if (!music) return;
  music.level = level;
  if (music.out && ctx) music.out.gain.setTargetAtTime(musicVolume(music), ctx.currentTime, 0.15);
}

/** Stop the loop, with a quick fade. */
export function stopMusic(): void {
  if (!music) return;
  clearInterval(music.timer);
  silenceMusic(music);
  music = null;
}

/** Cut off the notes already scheduled, with a quick fade; scheduling carries on from where it is when sound is back. */
function silenceMusic(playing: Playing): void {
  const { out, source } = playing;
  playing.out = null;
  playing.source = null;
  playing.next = 0;
  if (!out || !ctx) return;
  if (source) {
    playing.at = Math.max(0, ctx.currentTime - playing.startedAt) % playing.seconds;
    source.stop(ctx.currentTime + 0.3);
  }
  out.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
  setTimeout(() => out.disconnect(), 300);
}

/** Start a recorded track's player, from where it was, once its sound is ready. */
function playTrack(playing: Playing, track: Track, c: AudioContext, out: GainNode): void {
  if (playing.source) return;
  const sound = trackSound(c, track);
  if (!sound) return;
  const source = c.createBufferSource();
  source.buffer = sound;
  source.loop = true;
  // Browsers drop the silence an AAC file starts with (2112 samples); if one leaves it in, skip it, so the loop has no gap.
  const lead = Math.min(Math.max(0, sound.duration - track.seconds), 2112 / 44_100);
  source.loopStart = lead;
  source.loopEnd = lead + track.seconds;
  const gain = c.createGain();
  gain.gain.value = track.volume;
  source.connect(gain).connect(out);
  const when = c.currentTime + (playing.step === 0 ? playing.delay : 0) + 0.03;
  source.start(when, lead + playing.at);
  playing.source = source;
  playing.startedAt = when - playing.at;
  playing.step = 1; // Only the very first start waits for `delay`.
}

function scheduleMusic(playing: Playing): void {
  if (muted || !ctx || !master || document.hidden || ctx.state !== "running") {
    silenceMusic(playing);
    return;
  }
  if (!playing.out) {
    playing.out = ctx.createGain();
    playing.out.gain.value = musicVolume(playing);
    playing.out.connect(master);
  }
  const { loop } = playing;
  if ("src" in loop) return playTrack(playing, loop, ctx, playing.out);
  const recording = loops.get(playing.name);
  if (recording && typeof recording === "object") return playRecording(playing, loop, recording, ctx, playing.out);
  // Not recorded yet: note by note, for now.
  const length = 60 / loop.bpm / 4;
  // The first note, or the first after a pause (or a page so busy it fell behind): carry on from now.
  if (playing.next < ctx.currentTime) {
    playing.next = ctx.currentTime + (playing.step === 0 ? playing.delay : 0) + 0.03;
  }
  while (playing.next < ctx.currentTime + LOOKAHEAD) {
    const s = playing.step % 16;
    const bar = Math.floor(playing.step / 16) % loop.bars;
    loop.step({ c: ctx, out: playing.out, at: playing.next, points: 0, step: 0 }, bar, s);
    playing.next += length;
    playing.step++;
  }
}

/** How long one time round a loop is, in seconds. */
function loopSeconds(loop: Loop): number {
  return (loop.bars * 16 * 60) / loop.bpm / 4;
}

/** Long enough for the last notes of a loop to ring out: they carry on over its start (see recordLoop). */
const LOOP_TAIL_SECONDS = 3;
/** Each loop's recording, by name. */
const loops = new Map<LoopName, AudioBuffer | "recording" | "failed">();

/**
 * Record a loop, once: one time round, plus its last notes ringing out, which are then added onto its start, the way
 * they'd ring on into the next time round.
 */
function recordLoop(name: LoopName, loop: Loop): void {
  loops.set(name, "recording");
  const length = 60 / loop.bpm / 4;
  const steps = loop.bars * 16;
  const done = record(loopSeconds(loop) + LOOP_TAIL_SECONDS, (v) => {
    for (let i = 0; i < steps; i++) loop.step({ ...v, at: i * length }, Math.floor(i / 16), i % 16);
  });
  if (!done) return void loops.set(name, "failed");
  done.then(
    (sound) => {
      const data = sound.getChannelData(0);
      const end = Math.round(loopSeconds(loop) * sound.sampleRate);
      for (let i = end; i < data.length; i++) data[i - end] += data[i];
      loops.set(name, sound);
    },
    () => loops.set(name, "failed"),
  );
}

/** Play a loop from its recording: from where the notes have got to, or from where it was before a pause. */
function playRecording(playing: Playing, loop: Loop, sound: AudioBuffer, c: AudioContext, out: GainNode): void {
  if (playing.source) return;
  const length = 60 / loop.bpm / 4;
  const steps = loop.bars * 16;
  let when: number;
  let offset: number;
  if (playing.recorded) {
    // Back from a pause.
    when = c.currentTime + 0.03;
    offset = playing.at;
  } else if (playing.next > 0) {
    // Taking over from the notes, after the last one scheduled.
    when = Math.max(playing.next, c.currentTime);
    offset = (playing.step % steps) * length;
  } else {
    // The start (after `delay`), or where the notes had got to before a pause.
    when = c.currentTime + (playing.step === 0 ? playing.delay : 0) + 0.03;
    offset = (playing.step % steps) * length;
  }
  const source = c.createBufferSource();
  source.buffer = sound;
  source.loop = true;
  source.loopStart = 0;
  source.loopEnd = playing.seconds;
  source.connect(out);
  source.start(when, offset);
  playing.source = source;
  playing.startedAt = when - offset;
  playing.recorded = true;
}
