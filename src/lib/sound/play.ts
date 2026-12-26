// Playing sound effects, from their recordings once they have them.
import { pointsOf, type SoundName, soundPoints, SOUNDS, soundStep, stepsOf } from "./effects";
import { record } from "./record";
import { ctx, master, muted, setMuted, unlock } from "./engine";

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

/** Sound effects, turned up (about 4 dB) to stand out over the music. The limiter catches the loudest moments. */
const EFFECTS_VOLUME = 1.6;

const lastPlayed = new Map<SoundName, number>();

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
