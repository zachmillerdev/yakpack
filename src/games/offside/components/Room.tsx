import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import type { JoinError, RoomView, Settings, ShownPick, ShownQuestion } from "../protocol";
import { ANSWER_SECONDS, MAX_PLAYERS, QUESTION_COUNTS } from "../settings";
import { STATS_SINCE, getPlayer, questionTitle, roundOptions } from "../data";
import { useNow, useRoom } from "../lib/useRoom";
import RoomFooter from "../../../lib/rooms/RoomFooter";
import { forgetLeftRoom, rememberLeftRoom } from "../../../lib/rooms/tickets";
import { useScrollToTopOn } from "../../../lib/rooms/useScrollToTopOn";
import Reconnecting from "../../../lib/ui/Reconnecting";
import Failed from "../../../lib/rooms/Failed";
import { isPending } from "../../../lib/rooms/predict";
import OptionPicker from "../../../lib/ui/OptionPicker";
import { varMs } from "../lib/var";
import { RuleBar, bestLine, pickIsOffside, pickSummary, ruleTitle } from "./Parts";
import ui from "../../../lib/ui/ui.module.css";
import { GameSwitch, MovedNote, useFollowMove } from "../../../lib/rooms/GameSwitch";
import RowEnd from "../../../lib/rooms/RowEnd";
import YourName from "../../../lib/rooms/YourName";
import { useRoomFriends } from "../../../lib/friends/useRoomFriends";
import { TvCard, TvIcon } from "../../../lib/rooms/tv/TvCard";
import styles from "../Offside.module.css";
import { ReadyBar, ReadyScore } from "../../../lib/rooms/Ready";
import HostCrown from "../../../lib/rooms/HostCrown";
import NextBar from "../../../lib/rooms/NextBar";
import RoomCode from "../../../lib/rooms/RoomCode";

const JOIN_ERROR_MESSAGES: Record<JoinError, string> = {
  no_room: "There's no room with that code. Check the code and try again.",
  room_full: `That room is full (${MAX_PLAYERS} players).`,
  kicked: "The host removed you from the room.",
};

type Send = ReturnType<typeof useRoom>["send"];
type Pending = ReturnType<typeof useRoom>["pending"];

interface Props {
  code: string;
  name: string;
  /** Back to the home screen, with a message if joining failed. */
  onExit: (message?: string) => void;
  /** Arrived from a room that switched to this game: who switched (see GameSwitch.tsx). */
  movedBy?: string;
}

/** A room with friends: the lobby, then a question at a time (everyone picks a player), its reveal, and the standings. */
export default function Room({ code, name, onExit, movedBy }: Props) {
  const { room, you, status, error, pending, failed, send, leave, playHere, moved } = useRoom(code, name);
  // As the name you have now (you may have changed it in the lobby, or been given one).
  useFollowMove(moved, room?.players.find((p) => p.id === you)?.name ?? name);
  // "Ann switched to {game}", until the first game starts.
  const [showMoved, setShowMoved] = useState(!!movedBy);
  if (showMoved && room && room.phase !== "lobby") setShowMoved(false);
  useScrollToTopOn(room ? `${room.phase}:${room.index}:${room.standings === "on"}` : null);
  const inRoom = !!room;
  useEffect(() => {
    if (inRoom) forgetLeftRoom("offside:left");
  }, [inRoom]);
  useEffect(() => {
    if (error) onExit(JOIN_ERROR_MESSAGES[error]);
  }, [error, onExit]);

  if (!room || !you) {
    return (
      <section className={ui.panel}>
        <p className={ui.muted}>{status === "closed" ? "Couldn't connect to the room." : `Joining room ${code}…`}</p>
        {status === "closed" && (
          <button className={ui.btn} type="button" onClick={() => onExit()}>
            Back
          </button>
        )}
      </section>
    );
  }

  const isHost = !!room.players.find((p) => p.id === you)?.isHost;
  const exit = () => {
    if (room.phase === "question" || room.phase === "reveal") rememberLeftRoom("offside:left", room.code);
    leave();
    onExit();
  };

  return (
    <div className={styles.play}>
      <Failed failed={failed} />
      {status === "reconnecting" && <Reconnecting onLeave={exit} />}
      {status === "replaced" && <Reconnecting onLeave={exit} onPlayHere={playHere} />}
      {room.phase === "lobby" && showMoved && movedBy && movedBy !== room.players.find((p) => p.id === you)?.name && (
        <MovedNote by={movedBy} game="offside" />
      )}
      {room.phase === "lobby" && <Lobby room={room} you={you} isHost={isHost} send={send} pending={pending} />}
      {room.phase === "question" && <Question key={room.index} room={room} you={you} send={send} />}
      {room.phase === "reveal" && <Reveal key={room.index} room={room} you={you} isHost={isHost} send={send} pending={pending} />}
      {room.phase === "over" && <Over room={room} you={you} send={send} />}
      <RoomFooter
        code={room.phase === "lobby" ? null : room.code}
        onLeave={exit}
        sound={false}
        className={styles.roomFooter}
        codeClass={styles.code}
      />
    </div>
  );
}

// ── Lobby ─────────────────────────────────────────────────────────────────

function Lobby({ room, you, isHost, send, pending }: { room: RoomView; you: string; isHost: boolean; send: Send; pending: Pending }) {
  const friends = useRoomFriends("offside", room);
  const set = (s: Partial<Settings>) => send({ type: "settings", settings: s });
  return (
    <>
      <GameSwitch
        current="offside"
        isHost={isHost}
        titleClass={`${styles.kicker} ${styles.cardKicker}`}
        switching={pending}
        onSwitch={(game) => send({ type: "switchGame", game })}
      />
      <section className={ui.panel}>
        <RoomCode code={room.code} slug="offside" gameName="Offside" labelClass={ui.label} codeClass={styles.bigCode} />
        <TvCard screens={room.screens} isHost={isHost} onDrop={() => send({ type: "dropScreens" })} />
      </section>

      <section className={ui.panel}>
        <span className={ui.label}>
          Players ({room.players.length}/{MAX_PLAYERS})
        </span>
        <ul className={styles.roster}>
          {room.players.map((p) => (
            <li key={p.id} className={`${p.id === you ? styles.you : ""} ${p.connected ? "" : styles.away}`}>
              {p.id === you ? (
                <YourName
                  name={p.name}
                  tags={p.isHost && <HostCrown />}
                  others={room.players.filter((o) => o.id !== you).map((o) => o.name)}
                  onRename={(name) => send({ type: "rename", name })}
                />
              ) : (
                <span>
                  {p.name}
                  {p.isHost && <HostCrown />}
                  {!p.connected && <span className={styles.tag}>Away</span>}
                </span>
              )}
              <RowEnd
                player={p}
                you={you}
                isHost={isHost}
                ready={room.ready}
                friends={friends}
                onRemove={(playerId) => send({ type: "kick", playerId })}
              />
            </li>
          ))}
        </ul>
      </section>

      <section className={ui.panel}>
        <div className={styles.settings}>
          <div>
            <span className={ui.label}>Rounds</span>
            <div className={ui.seg} role="group" aria-label="Rounds">
              {QUESTION_COUNTS.map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={!isHost}
                  aria-pressed={room.settings.questions === n}
                  onClick={() => set({ questions: n })}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className={ui.label}>Time to answer</span>
            <div className={ui.seg} role="group" aria-label="Time to answer">
              {ANSWER_SECONDS.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-label={s ? undefined : "Unlimited"}
                  disabled={!isHost}
                  aria-pressed={room.settings.seconds === s}
                  onClick={() => set({ seconds: s })}
                >
                  {s ? `${s}s` : <span className={ui.inf}>∞</span>}
                </button>
              ))}
            </div>
          </div>
        </div>
        <ReadyBar className={styles.startRow} room={room} you={you} send={send} />
      </section>
    </>
  );
}

// ── A question ────────────────────────────────────────────────────────────

/** "Question 2 of 5" and the question itself, as a heading. */
function QuestionHead({ room, right }: { room: RoomView; right?: string }) {
  const q = room.question!;
  return (
    <div>
      <div className={styles.playTop}>
        <span className={styles.kicker}>
          Round {room.index + 1} of {room.count}
        </span>
        {right && <span className={styles.clock}>{right}</span>}
      </div>
      <h2 className={styles.question}>{questionTitle(q)}</h2>
      <p className={styles.hint}>{STATS_SINCE}</p>
    </div>
  );
}

function Question({ room, you, send }: { room: RoomView; you: string; send: Send }) {
  const timed = room.settings.seconds > 0;
  const now = useNow(timed);
  const q = room.question!;
  const options = useMemo(() => roundOptions(q), [q]);
  const [mine, setMine] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  const left = Math.max(0, Math.ceil(((room.deadline ?? now) - now) / 1000));
  const picked = mine ? getPlayer(mine) : null;
  const answered = !!room.players.find((p) => p.id === you)?.answered && picked;

  return (
    <section className={ui.panel}>
      <QuestionHead room={room} right={timed ? `0:${String(left).padStart(2, "0")}` : undefined} />
      <div style={{ marginTop: 10 }}>
        {/* Your pick's numbers (and so how it scores) stay hidden until the reveal, like everyone else's. */}
        <RuleBar q={q} />
      </div>
      {answered && !changing ? (
        <div className={styles.locked}>
          <span>
            Your pick: <b>{picked.name}</b>
          </span>
          <button className={ui.btn} type="button" onClick={() => setChanging(true)}>
            Change
          </button>
        </div>
      ) : (
        <div style={{ marginTop: 12 }}>
          <OptionPicker
            list={{ label: "Your pick", placeholder: "Pick a player…", noMatch: "Pick a player from the list.", options, people: true }}
            onPick={(id) => {
              setMine(id);
              setChanging(false);
              send({ type: "answer", pick: id });
            }}
            submitLabel="Lock in"
            hideLabel
            inline
            hints
          />
        </div>
      )}
      {timed && (
        <div className={styles.timer} aria-hidden="true">
          <i style={{ width: `${(100 * left) / room.settings.seconds}%` }} />
        </div>
      )}
      <div className={styles.who}>
        {room.players.map((p) => (
          <span key={p.id} className={p.answered ? styles.whoDone : ""}>
            {p.id === you ? "You" : p.name}
            {p.answered ? " ✓" : ""}
          </span>
        ))}
      </div>
    </section>
  );
}

// ── The reveal ────────────────────────────────────────────────────────────

/** An offside pick's numbers, or with a filter only what put it offside ("never Spanish"). */
const whyOver = (pick: ShownPick, q: ShownQuestion) => pickSummary(pick, q).replace(/^.* · (?=never )/, "");

/** Everyone's picks, best first, each with its points. */
function Picks({ room, you }: { room: RoomView; you: string }) {
  const q = room.question!;
  return (
    <ul className={`${styles.board} ${styles.picksBoard}`}>
      {room.answers.map((a) => {
        const over = !!a.pick && pickIsOffside(a.pick, q);
        return (
          <li key={a.playerId} className={a.playerId === you ? styles.you : ""}>
            <span className={styles.boardWho}>
              <b>
                {room.players.find((p) => p.id === a.playerId)?.name ?? "Someone"}
                {over && (
                  <span role="img" aria-label="Offside">
                    {" "}
                    🚩
                  </span>
                )}
              </b>
              <small>
                {a.pick ? (
                  <>
                    <span>{a.pick.name}</span>&nbsp;· {over ? whyOver(a.pick, q) : pickSummary(a.pick, q)}
                  </>
                ) : (
                  "No answer"
                )}
              </small>
            </span>
            <span className={`${styles.boardGain} ${a.points ? "" : styles.noGain}`}>+{a.points}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** After a round: everyone's total, and what the round added. */
function RoundStandings({ room, you }: { room: RoomView; you: string }) {
  const gains = new Map(room.answers.map((a) => [a.playerId, a.points]));
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  return (
    <ol className={styles.board}>
      {ranked.map((p) => {
        const gain = gains.get(p.id) ?? 0;
        return (
          <li key={p.id} className={p.id === you ? styles.you : ""}>
            <span className={styles.boardPlace}>{1 + ranked.filter((o) => o.score > p.score).length}</span>
            <b>{p.name}</b>
            <span className={`${styles.boardGain} ${gain ? "" : styles.noGain}`}>+{gain}</span>
            <span className={styles.pts}>{p.score}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** How long the host waits past the TV's VAR check for it to say it's done, before Next round comes on anyway. */
const TV_LATE_MS = 5_000;

/** With a TV: false until the TV has finished its VAR check (or should have, a while ago: it's gone, say). */
function useTvDone(room: RoomView): boolean {
  const tv = room.screens > 0;
  const [late, setLate] = useState(false);
  const answers = room.answers.length;
  useEffect(() => {
    if (!tv) return;
    const id = setTimeout(() => setLate(true), varMs(answers) + TV_LATE_MS);
    return () => clearTimeout(id);
  }, [tv, answers]);
  return !tv || room.revealDone || late;
}

function Reveal({ room, you, isHost, send, pending }: { room: RoomView; you: string; isHost: boolean; send: Send; pending: Pending }) {
  const q = room.question!;
  const last = room.index + 1 >= room.count;
  // With a TV, Next round waits for its VAR check, so the host can't cut it short.
  const tvDone = useTvDone(room);
  const tv = room.screens > 0;
  const standings = room.standings === "on" && !tv;
  return (
    <>
      <section className={ui.panel}>
        {tv ? (
          // The reveal's there (a VAR check, then the scoreboard): phones leave it to the TV.
          <>
            <QuestionHead room={room} />
            <p className={styles.watchTv}>
              <TvIcon />
              Watch the TV
            </p>
          </>
        ) : standings ? (
          <>
            <span className={styles.kicker}>
              After round {room.index + 1} of {room.count}
            </span>
            <h2 className={styles.question}>Standings</h2>
            <RoundStandings room={room} you={you} />
          </>
        ) : (
          <>
            <QuestionHead room={room} />
            <p className={styles.ruleLine}>{ruleTitle(q)}</p>
            <Picks room={room} you={you} />
            {room.best && (
              <p className={styles.bestLine}>
                <b>Best</b> {bestLine(room.best, q)}
              </p>
            )}
          </>
        )}
      </section>
      <NextBar
        key={String(standings)}
        room={room}
        isHost={isHost}
        busy={isPending(pending, "next")}
        disabled={!tvDone}
        onNext={() => send({ type: "next" })}
      >
        {room.standings === "next" && !tv ? "See standings" : last ? "See final standings" : "Next round"}
      </NextBar>
    </>
  );
}

// ── The end ───────────────────────────────────────────────────────────────

const MEDALS = ["🥇", "🥈", "🥉"];

function Standings({ room, you }: { room: RoomView; you: string }) {
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  let place = 0;
  return (
    <section className={ui.panel}>
      <ol className={styles.standings}>
        {ranked.map((p, i) => {
          if (i === 0 || p.score !== ranked[i - 1].score) place = i;
          return (
            <li key={p.id} className={p.id === you ? styles.you : ""}>
              <span aria-hidden="true">{MEDALS[place] ?? `${place + 1}.`}</span>
              <span>{p.name}</span>
              <ReadyScore check={room.ready} id={p.id}>
                <span className={styles.pts}>{p.score}</span>
              </ReadyScore>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Over({ room, you, send }: { room: RoomView; you: string; send: Send }) {
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  const top = ranked[0];
  const tie = ranked.length > 1 && ranked[1].score === top?.score;
  return (
    <>
      <section className={ui.panel}>
        <h2 className={styles.question}>
          {!top || top.score === 0 ? "Full time!" : tie ? "It's a tie! 🎉" : `${top.id === you ? "You win" : `${top.name} wins`}! 🎉`}
        </h2>
        <ReadyBar className={styles.startRow} room={room} you={you} send={send} again />
      </section>
      <Standings room={room} you={you} />
      {/* Below the standings, apart from the host's buttons. */}
      {room.gameId && (
        <div className={styles.linkRow}>
          <Link className={styles.textLink} to={`/offside/results/${room.gameId}`} state={{ room: room.code }}>
            Every round and pick →
          </Link>
        </div>
      )}
    </>
  );
}
