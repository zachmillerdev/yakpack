// Slice's sound effects: watches the room and plays a sound for each thing that happens (src/lib/sound.ts).
import { useEffect, useRef } from "react";
import { play, rightLength, setMusicLevel, startMusic, stopMusic } from "../../../lib/sound";
import { FINAL_SECONDS, type RoomView } from "../protocol";
import { useNow } from "./useRoom";
import { serverNow } from "../../../lib/rooms/clock";

/** Things that happen to other players are quieter than your own, so a room full of phones isn't a chorus. */
const OTHERS_VOLUME = 0.5;

/**
 * `tv`: this is a TV showing the room (see Tv.tsx), which plays everything that happens, at full volume. While a TV is
 * showing the room, phones only play what happens to you: your turn, your guesses, and how you did at the end.
 */
export function useSliceSounds(room: RoomView | null, you: string | null, tv = false): void {
  const previous = useRef<RoomView | null>(null);
  useEffect(() => {
    const before = previous.current;
    previous.current = room;
    // Nothing on the first look at a room (joining, or coming back): only changes make a sound.
    if (!room || (!you && !tv) || !before || before === room) return;
    // Whether this screen plays what happens to the whole room (on phones, only with no TV to play it).
    const shared = tv || !room.screens;

    if (room.phase === "lobby") {
      if (shared && before.phase === "lobby" && room.players.length > before.players.length) play("join");
      return;
    }
    if (room.phase === "finished") {
      if (before.phase !== "finished") {
        const top = Math.max(...room.players.map((p) => p.score));
        play(tv || room.players.find((p) => p.id === you)?.score === top ? "winner" : "gameOver");
      }
      return;
    }

    // A new category (the game starting, the next one, or a skip) gets one sound, and no "your turn" chime on top.
    // (With a countdown first, the "start" sound plays when it ends: see useCountdown.)
    if (room.phase === "turns" && (before.phase === "lobby" || before.phase === "finished")) {
      return shared && !room.startsAt ? play("start") : undefined;
    }
    // (A race counts down to every category: the countdown has the sound.)
    if (room.phase === "turns" && before.phase === "reveal") return shared && !room.startsAt ? play("next") : undefined;
    if (room.skipped && room.skipped !== before.skipped) return shared ? play("skip") : undefined;

    // A guess (or a turn timing out). It arrives with the turn passing on, or with the category ending.
    // `after`: how long its sound runs, so the next one follows instead of landing on top.
    let after = 0;
    if (room.round === before.round && before.phase === "turns" && room.log.length > before.log.length) {
      const entry = room.log[room.log.length - 1];
      const volume = entry.playerId === you || tv ? 1 : OTHERS_VOLUME;
      // Someone else's guess, with a TV showing the room: the TV plays it.
      if (entry.playerId === you || shared) {
        if (entry.result === "right") {
          play("right", { points: entry.points, volume });
          after = rightLength(entry.points);
        } else {
          // The big heart breaks on everyone's screen: its sound goes with it.
          const out = (room.lives[entry.playerId] ?? 0) === 0;
          play(out ? "out" : "heartbreak", { volume });
          after = out ? 1.1 : 0.6;
        }
      }
    }

    if (room.phase === "reveal" && before.phase === "turns") {
      if (!shared) return;
      // Timed with the banner at the top of the finished category (see .over in Slice.module.css).
      const allFound = !!room.category?.answers.every((a) => a.foundBy);
      play(allFound ? "allFound" : "roundOver", { delay: allFound ? Math.max(after, 0.45) : Math.max(after, 1) });
    } else if (room.phase === "turns" && room.turn === you && (before.turn !== you || before.phase !== "turns")) {
      play("yourTurn", { delay: after });
    }
  }, [room, you, tv]);
}

/** The last seconds of a turn (while `active`): a tick each second, and a double tick for the last one. */
export function useTicks(secondsLeft: number | null, active: boolean): void {
  useEffect(() => {
    if (!active || secondsLeft == null || secondsLeft <= 0 || secondsLeft > FINAL_SECONDS) return;
    play(secondsLeft === 1 ? "tickLast" : "tick");
  }, [secondsLeft, active]);
}

/**
 * The 3-2-1 countdown at the start of a game: the seconds left (0 once it's over, or with none). With `sounds`, a
 * tick each second, then the "start" notes as the first turn starts.
 */
export function useCountdown(startsAt: number | null, sounds: boolean): number {
  // (The clock may not have ticked since the lobby: never count from an older time than now.)
  const now = Math.max(useNow(startsAt != null && serverNow() < startsAt), serverNow());
  const count = startsAt && now < startsAt ? Math.ceil((startsAt - now) / 1000) : 0;
  const counted = useRef(false);
  useEffect(() => {
    if (count > 0) {
      counted.current = true;
      if (sounds) play("tick");
    } else if (counted.current) {
      counted.current = false;
      if (sounds) play("start");
    }
  }, [count, sounds]);
  return count;
}

/** How far the music dips, and for how long, as a category or the game ends (its banner or fanfare plays then). */
const ENDING_MUSIC_LEVEL = 0.3;
const ENDING_MS = 3000;

/**
 * Slice's music (`sunnyHop`) while `on`, apart from a 3-2-1 countdown (`count`, from useCountdown): it starts again
 * just after the "start" notes. It's turned down for a moment as a category ends or the game does, so its sound stands
 * out. Played by a TV showing a room (the whole time) and by a daily pie (while it's played).
 */
export function useSliceMusic(room: RoomView | null, count: number, on: boolean): void {
  const music = on && !!room && count === 0;
  const afterCountdown = !!room?.startsAt;
  useEffect(() => {
    if (!music) return;
    startMusic("sunnyHop", afterCountdown ? 0.5 : 0);
    return stopMusic;
  }, [music]); // oxlint-disable-line react-hooks/exhaustive-deps
  const ending = music && (room.phase === "reveal" || room.phase === "finished") ? `${room.phase}-${room.round}` : "";
  useEffect(() => {
    if (!ending) return;
    setMusicLevel(ENDING_MUSIC_LEVEL);
    const up = setTimeout(() => setMusicLevel(1), ENDING_MS);
    return () => {
      clearTimeout(up);
      setMusicLevel(1);
    };
  }, [ending]);
}
