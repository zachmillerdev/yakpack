// Her name on a TV (the /tv page): the room, big, for everyone to watch while their phones answer. The category and the clock
// over the garden, with a ✓ on each flower once its player has answered; then the reveal, where the flowers grow. Phones wait
// for it ("Watch the TV"). It plays the room's sounds.
import { useEffect, useRef } from "react";
import type { MovedMessage } from "../../../lib/rooms/switch";
import type { RoomView } from "../protocol";
import { getCategory, promptOf } from "../categories";
import { useNow, useRoomScreen } from "../lib/useRoom";
import { useReveal } from "../lib/reveal";
import { useTicks } from "../../../lib/useTicks";
import { play, prepare, type SoundName } from "../../../lib/sound";
import { TvConnecting, TvJoin, TvJoinQr, TvLeave, TvStage } from "../../../lib/rooms/tv/TvStage";
import Reconnecting from "../../../lib/ui/Reconnecting";
import SoundToggle from "../../../lib/ui/SoundToggle";
import { ReadyMark, TvReady } from "../../../lib/rooms/Ready";
import HostCrown from "../../../lib/rooms/HostCrown";
import TimerBar from "../../../lib/ui/TimerBar";
import { BestAnswers, FinalPoints, winnerLine } from "./Over";
import RoomGarden from "./RoomGarden";
import { Dot } from "./roomParts";
import Sky from "./Sky";
import ui from "../../../lib/ui/ui.module.css";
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
 * building a sound note by note in the middle of the reveal cuts it short.
 */
const TV_SOUNDS: SoundName[] = ["join", "start", "next", "lockIn", "tick", "tickLast", "word", "hiddenWord", "notWord", "winner"];

export default function HerNameTv({ code, onExit, onMoved }: Props) {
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
      <TvStage backdrop={<Sky />}>
        <header className={tv.head}>
          <span className={tv.brand}>
            Her <span>name</span>
          </span>
          <span className={tv.headRight}>
            {playing && (
              <span>
                Round <span className={ui.digits}>{room.index + 1}</span> of {room.count}
              </span>
            )}
            {room.phase !== "lobby" && <TvJoinQr game="her-name" code={room.code} />}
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

function TvLobby({ room }: { room: RoomView }) {
  const { rounds, seconds } = room.settings;
  return (
    <div className={tv.center}>
      <TvJoin game="her-name" code={room.code} />
      <ul className={tv.chips} aria-label="Players">
        {room.players.map((p) => (
          <li key={p.id} className={p.connected ? "" : tv.away}>
            <Dot player={p} />
            {p.name}
            {p.isHost && <HostCrown />}
            <ReadyMark check={room.ready} id={p.id} />
          </li>
        ))}
      </ul>
      <TvReady room={room} className={tv.foot}>
        {rounds} rounds · {seconds}s each
      </TvReady>
    </div>
  );
}

/** The category, the clock, and the garden as it stands, with a ✓ over each flower whose player has answered. */
function TvRound({ room }: { room: RoomView }) {
  const category = room.category ? getCategory(room.category) : undefined;
  const prompt = category && promptOf(category);
  const now = useNow(true);
  const left = Math.max(0, Math.ceil(((room.deadline ?? now) - now) / 1000));
  const waiting = room.players.some((p) => p.connected && !p.answered);
  useTicks(left, left <= FINAL_SECONDS && waiting);
  return (
    <div className={tv.round}>
      <div className={tv.head2}>
        <span className={tv.kicker}>{prompt?.lead}</span>
        <h2 className={tv.title}>{prompt?.title}</h2>
        {category?.note && <p className={tv.note}>{category.note}</p>}
      </div>
      {room.deadline && (
        <div className={tv.clock}>
          <TimerBar deadline={room.deadline} totalSeconds={room.settings.seconds} />
          <span className={`${tv.secs} ${left <= FINAL_SECONDS ? tv.low : ""}`} role="timer" aria-label="Time left">
            {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
          </span>
        </div>
      )}
      <RoomGarden players={room.players} you="" bed tv ticks />
    </div>
  );
}

/** The garden grows, fewest points first, and moves into its new order. */
function TvReveal({ room, onDone }: { room: RoomView; onDone: () => void }) {
  const { grown, moved } = useReveal(room.answers, true);
  const told = useRef(false);
  useEffect(() => {
    if (moved && !told.current) {
      told.current = true;
      onDone();
    }
  }, [moved, onDone]);
  const category = room.category ? getCategory(room.category) : undefined;
  return (
    <div className={tv.round}>
      <div className={tv.head2}>
        <h2 className={tv.title}>{category && promptOf(category).title}</h2>
      </div>
      <RoomGarden players={room.players} you="" bed tv answers={room.answers} grown={grown} moved={moved} />
    </div>
  );
}

function TvFinal({ room }: { room: RoomView }) {
  return (
    <div className={tv.final}>
      <div className={tv.head2}>
        <span className={tv.kicker}>Winner</span>
        <h2 className={tv.title}>{winnerLine(room, "")}</h2>
      </div>
      <div className={tv.finalRow}>
        <FinalPoints room={room} you="" />
        <BestAnswers room={room} you="" />
      </div>
      <TvReady room={room} className={tv.foot} />
    </div>
  );
}
