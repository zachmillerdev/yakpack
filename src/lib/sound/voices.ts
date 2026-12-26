// What sounds are built from: the wooden voice, plain tones and noise, and the bat, whistle and crowd made with them.
// Each draws itself into any audio engine: the page's, or one that's recording (record.ts).
import { ctx, master } from "./engine";

/** The ballpark's echo, one for each audio engine (the page's, and each one sounds are recorded with). */
const reverbs = new WeakMap<BaseAudioContext, ConvolverNode>();
let batSound: AudioBuffer | null = null;

export interface Voice {
  /** The page's audio engine, or one recording a sound ahead of time (see record.ts). */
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

export const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);

/** One plain tone with a quick attack and a fading tail. */
export function part(v: Voice, { f, to, t = 0, d = 0.15, g = 0.3, type = "sine", lowpass }: PartOptions): void {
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
export function wood(v: Voice, { f, to, t = 0, d = 0.15, g = 0.3 }: PartOptions): void {
  for (const p of WOOD) part(v, { f: f * p.m, to: to ? to * p.m : undefined, t, d: Math.max(0.03, d * p.d), g: g * p.g });
}
/** Wooden notes (MIDI numbers) one after another. */
export function run(v: Voice, notes: number[], step: number, d: number, g = 0.3, t = 0): void {
  notes.forEach((n, i) => wood(v, { f: midi(n), t: t + i * step, d, g }));
}

/** A held, organ-like note (for the ballpark organ). */
export function organ(v: Voice, f: number, t: number, d: number, g: number): void {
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
export function noise(v: Voice, { t = 0, d = 0.1, g = 0.3, freq = 2000, to, q = 1, kind = "bandpass", swell }: NoiseOptions): void {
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
export function hit(v: Voice, { t = 0, g = 1, echo = false, lowpass }: { t?: number; g?: number; echo?: boolean; lowpass?: number }): void {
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
export function whistle(v: Voice, { t = 0, d = 0.3, g = 0.22 }: { t?: number; d?: number; g?: number }): void {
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
export function crowd(v: Voice, { t = 0, d = 1.2, g = 0.3, swell = 0.25 }: { t?: number; d?: number; g?: number; swell?: number }): void {
  noise(v, { t, d, g, freq: 900, q: 0.6, swell });
  noise(v, { t: t + 0.05, d: d * 0.9, g: g * 0.3, freq: 2800, kind: "highpass", swell: swell * 1.2 });
}

/** A snare roll: a tap every 28ms for `d` seconds, getting louder. */
export function roll(v: Voice, { t = 0, d = 0.6, g = 0.32 }: { t?: number; d?: number; g?: number }): void {
  const taps = Math.floor(d / 0.028);
  for (let i = 0; i < taps; i++) {
    const level = g * (0.35 + (0.65 * i) / taps);
    noise(v, { t: t + i * 0.028, d: 0.04, g: level, freq: 3500, kind: "highpass" });
    part(v, { f: 200, t: t + i * 0.028, d: 0.03, g: level * 0.3 });
  }
}

/** A sharp crack: a heart breaking. */
export function crack(v: Voice, t = 0, g = 0.5): void {
  noise(v, { t, d: 0.07, g, freq: 3500, kind: "highpass" });
  noise(v, { t: t + 0.05, d: 0.12, g: g * 0.5, freq: 1200, q: 2 });
}

/** A ringing bell (Betcha's "Proved it"): a few out-of-tune overtones, the higher ones dying sooner. */
export function ding(v: Voice, f: number, t: number, d = 1.3, g = 0.08): void {
  for (const [m, level, len] of [
    [1, 1, 1],
    [2.76, 0.4, 0.5],
    [5.4, 0.2, 0.25],
    [8.9, 0.08, 0.12],
  ])
    part(v, { f: f * m, t, d: d * len, g: g * level });
}
