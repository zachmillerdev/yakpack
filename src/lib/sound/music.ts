// Playing the music: starting, stopping and turning it down, from its recording once it has one. Notes are scheduled a
// moment ahead, a 16th at a time, so the beat stays steady when the page is busy.
import { record } from "./record";
import { ctx, hushed, master, muted, onRetire } from "./engine";
import { type Loop, type LoopName, LOOPS, type Track, type TrackName, TRACKS } from "./loops";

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
/** The same in a hidden page, where browsers run timers only about once a second. */
const HIDDEN_LOOKAHEAD = 1.5;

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
onRetire(() => {
  if (music) silenceMusic(music);
});

/**
 * Start downloading a track's file now, so it's ready by the time its music starts (a page with a "Ready?" screen calls
 * this when it opens). Loops made in the browser need nothing.
 */
export function preloadMusic(name: TrackName): void {
  fetchTrack(TRACKS[name]);
}

/**
 * Start a loop (stopping any other), after `delay` seconds. It keeps going until stopMusic. Like the sound effects, it
 * waits for the player's first tap, and goes quiet while sound is muted, or the page is hidden (except on a computer: see
 * isComputer).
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
export function silenceMusic(playing: Playing): void {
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
  if (muted || !ctx || !master || hushed() || ctx.state !== "running") {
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
  const until = ctx.currentTime + (document.hidden ? HIDDEN_LOOKAHEAD : LOOKAHEAD);
  while (playing.next < until) {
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
