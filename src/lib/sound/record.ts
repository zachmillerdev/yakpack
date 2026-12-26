// Building a sound note by note as it plays is real work, and a slow device (a TV's browser) falls behind and stutters. So
// each sound effect and music loop is recorded once, in the background, and played from the recording after that: then the
// browser has next to nothing to do while it plays.
import type { Voice } from "./voices";

/** The rate sounds are recorded at: plenty for these sounds, and less work than the usual 44,100 or 48,000. */
const RECORD_RATE = 32_000;

/** Record `seconds` of what `draw` plays from time 0, or null if this browser can't. */
export function record(seconds: number, draw: (v: Voice) => void): Promise<AudioBuffer> | null {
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
