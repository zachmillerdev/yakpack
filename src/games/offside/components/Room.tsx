import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import type { Answer, JoinError, RoomView, Settings, ShownPick } from "../protocol";
import { ANSWER_SECONDS, MAX_PLAYERS, QUESTION_COUNTS } from "../settings";
import { getPlayer, questionTitle, roundOptions } from "../data";
import { useNow, useRoom } from "../lib/useRoom";
import { forgetLeftRoom, rememberLeftRoom } from "../../../lib/rooms/tickets";
import { useScrollToTopOn } from "../../../lib/rooms/useScrollToTopOn";
import Reconnecting from "../../ballpark/components/Reconnecting";
import OptionPicker from "../../ballpark/components/OptionPicker";
import { varMs } from "../lib/var";
import { RuleBar, bestLine, pickIsOffside, pickSummary, ruleTitle } from "./Parts";
import ui from "../../ballpark/components/ui.module.css";
import { GameSwitch, MovedNote, useFollowMove } from "../../../lib/rooms/GameSwitch";
import YourName from "../../../lib/rooms/YourName";
import { TvCard, TvIcon } from "../../../lib/rooms/tv/TvCard";
import styles from "../Offside.module.css";

const JOIN_ERROR_MESSAGES: Record<JoinError, string> = {
  no_room: "There's no room with that code. Check the code and try again.",
  room_full: `That room is full (${MAX_PLAYERS} players).`,
  game_in_progress: "That room's game has already started.",
  kicked: "The host removed you from the room.",
};

type Send = ReturnType<typeof useRoom>["send"];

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
  const { room, you, status, error, send, leave, playHere, moved } = useRoom(code, name);
  // As the name you have now (you may have changed it in the lobby, or been given one).
  useFollowMove(moved, room?.players.find((p) => p.id === you)?.name ?? name);
  // "Ann switched to {game}", until the first game starts.
  const [showMoved, setShowMoved] = useState(!!movedBy);
  if (showMoved && room && room.phase !== "lobby") setShowMoved(false);
  useScrollToTopOn(room ? `${room.phase}:${room.index}` : null);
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
      {status === "reconnecting" && <Reconnecting onLeave={exit} />}
      {status === "replaced" && <Reconnecting onLeave={exit} onPlayHere={playHere} />}
      {room.phase === "lobby" && showMoved && movedBy && movedBy !== room.players.find((p) => p.id === you)?.name && (
        <MovedNote by={movedBy} game="offside" />
      )}
      {room.phase === "lobby" && <Lobby room={room} you={you} isHost={isHost} send={send} />}
      {room.phase === "question" && <Question key={room.index} room={room} you={you} send={send} />}
      {room.phase === "reveal" && <Reveal key={room.index} room={room} you={you} isHost={isHost} send={send} />}
      {room.phase === "over" && <Over room={room} you={you} isHost={isHost} send={send} />}
      <div className={styles.roomFooter}>
        <span>
          Room <span className={styles.code}>{room.code}</span>
        </span>
        <button className={`${ui.btn} ${ui.small}`} type="button" onClick={exit}>
          Leave room
        </button>
      </div>
    </div>
  );
}

// ── Lobby ─────────────────────────────────────────────────────────────────

function Lobby({ room, you, isHost, send }: { room: RoomView; you: string; isHost: boolean; send: Send }) {
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}/offside?room=${room.code}`;
  const host = room.players.find((p) => p.isHost);
  const set = (s: Partial<Settings>) => send({ type: "settings", settings: { ...room.settings, ...s } });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <GameSwitch
        current="offside"
        isHost={isHost}
        tv={room.screens > 0}
        titleClass={`${styles.kicker} ${styles.cardKicker}`}
        onSwitch={(game) => send({ type: "switchGame", game })}
      />
      <section className={ui.panel}>
        <span className={styles.kicker}>Room code</span>
        <p className={styles.bigCode}>{room.code}</p>
        <p className={ui.muted}>
          Friends can join with this code on Yak Pack's home page, or a link.{" "}
          <button className={`${ui.btn} ${ui.small}`} type="button" onClick={copy}>
            {copied ? "Copied" : "Copy link"}
          </button>
        </p>
        <TvCard screens={room.screens} isHost={isHost} onDrop={() => send({ type: "dropScreens" })} />
      </section>

      <section className={ui.panel}>
        <span className={styles.kicker}>
          Players ({room.players.length}/{MAX_PLAYERS})
        </span>
        <ul className={styles.roster}>
          {room.players.map((p) => (
            <li key={p.id} className={p.connected ? "" : styles.away}>
              {p.id === you ? (
                <YourName
                  name={p.name}
                  tags={
                    <>
                      {p.isHost && <span className={styles.tag}>Host</span>}
                      <span className={styles.tag}>You</span>
                    </>
                  }
                  others={room.players.filter((o) => o.id !== you).map((o) => o.name)}
                  onRename={(name) => send({ type: "rename", name })}
                />
              ) : (
                <span>
                  {p.name}
                  {p.isHost && <span className={styles.tag}>Host</span>}
                  {!p.connected && <span className={styles.tag}>Away</span>}
                </span>
              )}
              {isHost && p.id !== you && (
                <button className={`${ui.btn} ${ui.small}`} type="button" onClick={() => send({ type: "kick", playerId: p.id })}>
                  Remove
                </button>
              )}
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
        <p className={ui.muted}>Everyone picks one player a round. The best answer scores 100.</p>
        <div className={styles.startRow}>
          {isHost ? (
            <>
              <button className={`${ui.btn} ${ui.primary}`} type="button" onClick={() => send({ type: "start" })}>
                Start game
              </button>
              {room.players.length < 2 && <span className={ui.muted}>Start solo or wait for friends.</span>}
            </>
          ) : (
            <span className={ui.muted}>Waiting for {host?.name ?? "the host"} to start the game…</span>
          )}
        </div>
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
          <button className={`${ui.btn} ${ui.small}`} type="button" onClick={() => setChanging(true)}>
            Change
          </button>
        </div>
      ) : (
        <div style={{ marginTop: 12 }}>
          <OptionPicker
            list={{ label: "Your pick", placeholder: "Pick a player…", noMatch: "Pick a player from the list.", options }}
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

function AnswerRow({ answer, room, you }: { answer: Answer; room: RoomView; you: string }) {
  const q = room.question!;
  const who = room.players.find((p) => p.id === answer.playerId);
  const over = !!answer.pick && pickIsOffside(answer.pick, q);
  return (
    <li className={`${styles.answer} ${over ? styles.answerOver : ""}`}>
      <span className={styles.answerWho}>
        {answer.playerId === you ? "You" : (who?.name ?? "Someone")}
        {over && <span className={styles.offsideTag}>🚩 Offside</span>}
      </span>
      <span className={styles.answerPts}>{answer.points}</span>
      <span className={styles.answerPick}>{answer.pick ? answer.pick.name : "No answer"}</span>
      {answer.pick && <PickStats pick={answer.pick} room={room} />}
    </li>
  );
}

function PickStats({ pick, room }: { pick: ShownPick; room: RoomView }) {
  const q = room.question!;
  return <span className={styles.answerStats}>{pickSummary(pick, q)}</span>;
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

function Reveal({ room, you, isHost, send }: { room: RoomView; you: string; isHost: boolean; send: Send }) {
  const q = room.question!;
  const last = room.index + 1 >= room.count;
  const host = room.players.find((p) => p.isHost);
  // With a TV, Next round waits for its VAR check, so the host can't cut it short.
  const tvDone = useTvDone(room);
  const next = isHost ? (
    <button className={`${ui.btn} ${ui.primary}`} type="button" disabled={!tvDone} onClick={() => send({ type: "next" })}>
      {last ? "See final standings" : "Next round"}
    </button>
  ) : (
    <span className={ui.muted}>Waiting for {host?.name ?? "the host"} to go on…</span>
  );
  // With a TV, the reveal's there (a VAR check, then the scoreboard): phones leave it to the TV.
  if (room.screens > 0)
    return (
      <section className={ui.panel}>
        <QuestionHead room={room} />
        <p className={styles.watchTv}>
          <TvIcon />
          Watch the TV
        </p>
        {isHost && <div className={`${styles.startRow} ${styles.centerRow}`}>{next}</div>}
      </section>
    );
  return (
    <>
      <section className={ui.panel}>
        <QuestionHead room={room} />
        <div style={{ marginTop: 10 }}>
          <div className={styles.limit}>
            <span className={styles.limitTitle}>{ruleTitle(q)}</span>
          </div>
        </div>
        <ul className={styles.answers}>
          {room.answers.map((a) => (
            <AnswerRow key={a.playerId} answer={a} room={room} you={you} />
          ))}
        </ul>
        {room.best && (
          <div className={styles.fyi} style={{ marginTop: 12 }}>
            <span className={styles.kicker}>Best answer</span>
            <p className={styles.fyiTeam}>{bestLine(room.best, q)}</p>
          </div>
        )}
        <div className={styles.startRow}>{next}</div>
      </section>
      <Standings room={room} you={you} title="Standings" />
    </>
  );
}

// ── The end ───────────────────────────────────────────────────────────────

const MEDALS = ["🥇", "🥈", "🥉"];

function Standings({ room, you, title }: { room: RoomView; you: string; title?: string }) {
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  let place = 0;
  return (
    <section className={ui.panel}>
      {title && <span className={styles.kicker}>{title}</span>}
      <ol className={styles.standings}>
        {ranked.map((p, i) => {
          if (i === 0 || p.score !== ranked[i - 1].score) place = i;
          return (
            <li key={p.id} className={place === 0 && p.score > 0 ? styles.first : ""}>
              <span aria-hidden="true">{MEDALS[place] ?? `${place + 1}.`}</span>
              <span>
                {p.name}
                {p.id === you && " (you)"}
              </span>
              <span className={styles.pts}>{p.score}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Over({ room, you, isHost, send }: { room: RoomView; you: string; isHost: boolean; send: Send }) {
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  const top = ranked[0];
  const tie = ranked.length > 1 && ranked[1].score === top?.score;
  const host = room.players.find((p) => p.isHost);
  return (
    <>
      <section className={ui.panel}>
        <h2 className={styles.question}>
          {!top || top.score === 0 ? "Full time!" : tie ? "It's a tie! 🎉" : `${top.id === you ? "You win" : `${top.name} wins`}! 🎉`}
        </h2>
        <div className={styles.startRow}>
          {isHost ? (
            <>
              <button className={`${ui.btn} ${ui.primary}`} type="button" onClick={() => send({ type: "playAgain" })}>
                Play again
              </button>
              <button className={ui.btn} type="button" onClick={() => send({ type: "lobby" })}>
                Change settings
              </button>
            </>
          ) : (
            <span className={ui.muted}>Waiting for {host?.name ?? "the host"} to start the next game…</span>
          )}
        </div>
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
