// Sound effects and music for the games, made in the browser with Web Audio: no audio files, but for a recorded track or
// two. Every melodic sound uses one "wooden" voice (short, dry knocks, like a xylophone); thuds, cracks and whooshes are
// plain tones and filtered noise, and the home run's bat is modelled on a real one. How it all works: docs/sound.md.
//
// Browsers only allow sound after the player has tapped or typed something, so nothing plays before that, and a sound that
// can't play is dropped rather than played late.
//
// This is what the games use; the other files here are how it's done.
export { keepAwake, setMuted, soundState, useSoundState, wokenByTap, type SoundState } from "./engine";
export { onsideStep, rightLength, type SoundName } from "./effects";
export { play, prepare, soundOn, type PlayOptions } from "./play";
export { preloadMusic, setMusicLevel, startMusic, stopMusic } from "./music";
export type { LoopName, TrackName } from "./loops";
