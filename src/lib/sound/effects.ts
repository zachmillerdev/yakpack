// Every sound effect, as notes. Each is timed to the animation it goes with (docs/sound.md). To add one, add its name to
// SoundName and how it sounds to SOUNDS.
import { crack, crowd, ding, hit, midi, noise, organ, part, roll, run, type Voice, whistle, wood } from "./voices";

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

/** Dibs: each letter of a word one step up this scale (pentatonic, so a long word never hits a wrong note). */
const LETTER_SCALE = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84];
/** Dibs: a found word's run of notes, 3 for a 3-letter word up to 6 for 6 letters or more. */
const wordNotes = (length: number) => [72, 76, 79, 84, 88, 91].slice(0, Math.min(6, Math.max(3, length)));

const RIGHT_STEP = 0.07;
const RIGHT_SCALE = [72, 76, 79, 84, 88, 91];
const rightNotes = (points: number) => RIGHT_SCALE.slice(0, Math.min(RIGHT_SCALE.length, 2 + Math.floor(points / 9)));

export const SOUNDS: Record<SoundName, (v: Voice) => void> = {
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

/** Offside's "onside" call for a pick worth `points` (out of 100): 0 for a so-so pick, 1 for a good one, 2 for a great one. */
export function onsideStep(points: number): number {
  return points > 75 ? 2 : points > 35 ? 1 : 0;
}

/** How long the "right" sound runs for a slice worth `points`, so the next sound can wait for it. */
export function rightLength(points: number): number {
  return rightNotes(points).length * RIGHT_STEP + 0.12;
}

/** Every step a sound can take (most have just the one, 0). */
export function stepsOf(name: SoundName): number[] {
  if (name === "letter") return LETTER_SCALE.map((_, i) => i);
  if (name === "onside") return [0, 1, 2];
  if (name === "word" || name === "themeWord") return [3, 4, 5, 6];
  return [0];
}

/** Every points a sound can sound different for: only Slice's right answer (more notes for more points). */
export function pointsOf(name: SoundName): number[] {
  if (name !== "right") return [0];
  return [...new Set(Array.from({ length: 101 }, (_, p) => soundPoints(name, p)))];
}

/**
 * The points a sound is recorded under: points that sound the same share one recording (and a sound that doesn't
 * change with points has just the one). A right answer gets a note for every 9 points, up to the scale's top, and a
 * shimmer from 25.
 */
export function soundPoints(name: SoundName, points: number): number {
  if (name !== "right") return 0;
  const notes = Math.min(Math.floor(points / 9), RIGHT_SCALE.length - 2);
  return points >= 25 ? Math.max(25, notes * 9) : notes * 9;
}

/** The step a sound is recorded under: steps that sound the same (a 7-letter word and a 6-letter one) share one. */
export function soundStep(name: SoundName, step: number): number {
  if (name === "letter") return Math.max(0, Math.min(step, LETTER_SCALE.length - 1));
  if (name === "word" || name === "themeWord") return Math.min(6, Math.max(3, step));
  return step;
}
