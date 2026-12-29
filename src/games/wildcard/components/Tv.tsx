// Wildcard on a TV (the /tv page): the room, big, for everyone to watch while their phones answer. The category and the
// clock, with a card per player (face down once they've answered), then the reveal: the cards flip, lowest points first,
// and the standings with everyone's answer. Phones wait for it ("Watch the TV"). It plays the room's sounds.
import { useEffect, useRef } from "react";
import type { MovedMessage } from "../../../lib/rooms/switch";
import { PLAYER_COLORS, type PublicPlayer, type RoomView } from "../protocol";
import { getCategory, noteOf, promptOf } from "../categories";
import { useRoomScreen } from "../lib/useRoom";
import { useNow } from "../lib/guess";
import { useReveal } from "../lib/reveal";
import { useTicks } from "../../../lib/useTicks";
import { play, prepare, type SoundName } from "../../../lib/sound";
import { TvConnecting, TvJoin, TvJoinQr, TvLeave, TvStage } from "../../../lib/rooms/tv/TvStage";
import Reconnecting from "../../../lib/ui/Reconnecting";
import SoundToggle from "../../../lib/ui/SoundToggle";
import { ReadyMark, TvReady } from "../../../lib/rooms/Ready";
import HostCrown from "../../../lib/rooms/HostCrown";
import Jungle from "./Jungle";
import PlayingCard from "./PlayingCard";
import TimerBar from "../../../lib/ui/TimerBar";
import { CardTable } from "./Reveal";
import { BestAnswers, Standings, winnerLine } from "./Standings";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Wildcard.module.css";
import tv from "./Tv.module.css";

/** The last seconds of a round tick, while anyone's still to answer. */
const FINAL_SECONDS = 5;

interface Props {
  code: string;
  /** Back to the games: the room's gone (`no_room`), or the host disconnected this TV (`kicked`). */
  onExit: (reason?: "no_room" | "kicked") => void;
  /** The host switched the room to another game: show that game's room instead. */
  onMoved: (moved: MovedMessage) => void;
}

/**
 * The sounds a TV plays, recorded as soon as it opens (as the other games' TVs do): a TV's browser is slow, and
 * building a sound note by note in the middle of the reveal's quick run of cards cuts it short.
 */
const TV_SOUNDS: SoundName[] = ["join", "start", "next", "lockIn", "tick", "tickLast", "word", "hiddenWord", "notWord", "winner"];

export default function WildcardTv({ code, onExit, onMoved }: Props) {
  const { room, status, error, moved, send } = useRoomScreen(code);
  useEffect(() => prepare(TV_SOUNDS), []);
  useRoomSounds(room);
  useEffect(() => {
    if (moved) onMoved(moved);
  }, [moved, onMoved]);
  useEffect(() => {
    if (error) onExit(error === "kicked" ? "kicked" : "no_room");
  }, [error, onExit]);

  if (!room) return <TvConnecting code={code} failed={status === "closed"} />;
  const playing = room.phase === "round" || room.phase === "reveal";

  return (
    <>
      {status === "reconnecting" && <Reconnecting onLeave={() => onExit()} />}
      <TvStage backdrop={<Jungle tv />}>
        <header className={tv.head}>
          <span className={tv.brand}>Wildcard</span>
          <span className={tv.headRight}>
            {playing && (
              <span>
                Round <span className={ui.digits}>{room.index + 1}</span> of {room.count}
              </span>
            )}
            {room.phase !== "lobby" && <TvJoinQr game="wildcard" code={room.code} />}
            {room.phase !== "lobby" && (
              <span>
                Room <b className={tv.code}>{room.code}</b>
              </span>
            )}
            <SoundToggle />
            <TvLeave onLeave={() => onExit()} />
          </span>
        </header>
        {room.phase === "lobby" && <TvLobby room={room} />}
        {room.phase === "round" && <TvRound key={room.index} room={room} />}
        {room.phase === "reveal" && <TvReveal key={room.index} room={room} onDone={() => send({ type: "revealDone" })} />}
        {room.phase === "over" && <TvFinal room={room} />}
      </TvStage>
    </>
  );
}

/** The room's sounds: someone joining, the first round, the next one, and the winner. (The reveal plays its own.) */
function useRoomSounds(room: RoomView | null): void {
  const previous = useRef<RoomView | null>(null);
  useEffect(() => {
    const before = previous.current;
    previous.current = room;
    if (!room || !before || before === room) return;
    if (room.phase === "lobby" && before.phase === "lobby" && room.players.length > before.players.length) play("join");
    else if (room.phase === "round" && before.phase !== "round") play(before.phase === "reveal" ? "next" : "start");
    else if (room.phase === "round" && room.players.filter((p) => p.answered).length > before.players.filter((p) => p.answered).length)
      play("lockIn");
    else if (room.phase === "over" && before.phase !== "over") play("winner");
  }, [room]);
}

const dot = (p: PublicPlayer) => (
  <span className={tv.dot} style={{ background: PLAYER_COLORS[p.color % PLAYER_COLORS.length] }} aria-hidden="true" />
);

function TvLobby({ room }: { room: RoomView }) {
  const { rounds, seconds } = room.settings;
  return (
    <div className={tv.center}>
      <TvJoin game="wildcard" code={room.code} />
      <ul className={tv.chips} aria-label="Players">
        {room.players.map((p) => (
          <li key={p.id} className={p.connected ? "" : tv.away}>
            {dot(p)}
            {p.name}
            {p.isHost && <HostCrown />}
            <ReadyMark check={room.ready} id={p.id} />
          </li>
        ))}
      </ul>
      <TvReady room={room} className={tv.foot}>
        {rounds} rounds · {seconds ? `${seconds}s each` : "no time limit"}
      </TvReady>
    </div>
  );
}

/** The category, the clock, and a card for each player: face down once they've answered, "Thinking…" until then. */
function TvRound({ room }: { room: RoomView }) {
  const category = room.category ? getCategory(room.category) : undefined;
  const note = category && noteOf(category);
  const now = useNow(room.deadline != null);
  const left = room.deadline ? Math.max(0, Math.ceil((room.deadline - now) / 1000)) : null;
  const players = room.players.filter((p) => p.connected || p.answered);
  const inCount = players.filter((p) => p.answered).length;
  useTicks(left, left != null && left <= FINAL_SECONDS && inCount < players.length);
  return (
    <div className={tv.round}>
      <div className={tv.roundHead}>
        <div>
          <h2 className={tv.title}>{category ? promptOf(category) : "A new category"}</h2>
          {note && <p className={tv.note}>{note}</p>}
        </div>
      </div>
      {room.deadline && left != null && room.settings.seconds ? (
        <div className={tv.clock}>
          <TimerBar deadline={room.deadline} totalSeconds={room.settings.seconds} />
          <span className={`${ui.digits} ${tv.secs} ${left <= FINAL_SECONDS ? tv.low : ""}`} role="timer" aria-label="Time left">
            {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
          </span>
        </div>
      ) : null}
      <div className={tv.table} style={{ ["--seats" as string]: players.length }}>
        {players.map((p) => (
          <div key={p.id} className={tv.seat}>
            {p.answered ? (
              <PlayingCard state="faceDown" name="✓" foot="" className={tv.check} />
            ) : (
              <div className={`${styles.card} ${tv.thinking}`} />
            )}
            <span className={tv.seatName}>
              {dot(p)}
              <span>{p.name}</span>
            </span>
          </div>
        ))}
      </div>
      <p className={tv.foot}>
        {inCount} of {players.length} locked in
      </p>
    </div>
  );
}

/** The cards flip, lowest points first; then the standings, with everyone's answer. */
function TvReveal({ room, onDone }: { room: RoomView; onDone: () => void }) {
  const reveal = useReveal(room, true);
  const told = useRef(false);
  useEffect(() => {
    if (reveal.done && !told.current) {
      told.current = true;
      onDone();
    }
  }, [reveal.done, onDone]);
  const category = room.category ? getCategory(room.category) : undefined;
  if (!reveal.done)
    return (
      <div className={tv.round}>
        <h2 className={tv.title}>{category?.title}</h2>
        <div style={{ ["--seats" as string]: room.players.length }} className={tv.bigTable}>
          <CardTable room={room} you="" flipped={reveal.flipped} latest={reveal.latest} big />
        </div>
      </div>
    );
  return (
    <div className={tv.standings}>
      <Standings room={room} you="" title={`Standings · ${category?.title ?? ""}`} answers />
    </div>
  );
}

function TvFinal({ room }: { room: RoomView }) {
  return (
    <div className={tv.final}>
      <div className={tv.winner}>
        <span className={tv.kicker}>Winner</span>
        <h2 className={tv.title}>{winnerLine(room, "")}</h2>
      </div>
      <div className={tv.finalRow}>
        <Standings room={room} you="" title="Final points" final />
        <BestAnswers room={room} you="" />
      </div>
      <TvReady room={room} className={tv.foot} />
    </div>
  );
}
