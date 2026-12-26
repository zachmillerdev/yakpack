// The background music. Loops are written in the same voices as the sound effects and in C major, so the effects (which
// are in C too) land in tune on top. They sit mostly below the effects' notes, which start an octave above middle C, so the
// two don't blur. There are recorded tracks too (TRACKS, in src/lib/music), played as they are.
import barrioBloomFile from "../music/barrio-bloom.m4a";
import { midi, noise, part, type Voice, wood } from "./voices";

export type LoopName = "musicBox" | "sunnyHop" | TrackName;
export type TrackName = "barrioBloom";

export interface Loop {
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

export const LOOPS: Record<Exclude<LoopName, TrackName>, Loop> = {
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
export interface Track {
  src: string;
  /** How long one time round is, in seconds. */
  seconds: number;
  volume: number;
}

export const TRACKS: Record<TrackName, Track> = {
  /** Her name, in the Daily roll call and Name them all: a chill Afro-pop sway (kalimba, marimba, nylon guitar). 64 beats at 118 BPM. */
  barrioBloom: { src: barrioBloomFile, seconds: (64 * 60) / 118, volume: 0.65 },
};
