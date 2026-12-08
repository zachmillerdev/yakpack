import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import type { Faceoff, JoinError, PublicPlayer, RoomView, Settings } from "../protocol";
import { PLAYER_COLORS } from "../protocol";
import {
  ANSWER_MAX_CHARS,
  BET_POINTS,
  BET_SECONDS,
  BID_SECONDS,
  ENDING_MS,
  MAX_PLAYERS,
  TV_RESULT_MS,
  MIN_PLAYERS,
  NAME_MINUTES,
  ROUND_COUNTS,
} from "../settings";
import { endingText, judgeLine, namedLine, statsLine } from "../lib/text";
import { useNow, useRoom } from "../lib/useRoom";
import { useBetchaSounds, useGoSound, useMissSound } from "../lib/useSounds";
import { forgetLeftRoom, rememberLeftRoom } from "../../../lib/rooms/tickets";
import { useScrollToTopOn } from "../../../lib/rooms/useScrollToTopOn";
import { useKeepTopAboveKeyboard } from "../../ballpark/lib/viewport";
import BusyButton from "../../ballpark/components/BusyButton";
import Reconnecting from "../../ballpark/components/Reconnecting";
import SoundToggle from "../../ballpark/components/SoundToggle";
import { GameSwitch, MovedNote, useFollowMove } from "../../../lib/rooms/GameSwitch";
import YourName, { RemovePlayer } from "../../../lib/rooms/YourName";
import { TvCard } from "../../../lib/rooms/tv/TvCard";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Betcha.module.css";

const JOIN_ERROR_MESSAGES: Record<JoinError, string> = {
  no_room: "There's no room with that code. Check the code and try again.",
  room_full: `That room is full (${MAX_PLAYERS} players).`,
  game_in_progress: "That room's game has already started.",
  kicked: "The host removed you from the room.",
};

type Send = ReturnType<typeof useRoom>["send"];
type Notice = ReturnType<typeof useRoom>["notice"];

interface Props {
  code: string;
  name: string;
  onExit: (message?: string) => void;
  movedBy?: string;
}

interface Ctx {
  room: RoomView;
  fo: Faceoff;
  you: string;
  isHost: boolean;
  send: Send;
  /** Waiting on the server for something just sent (a bid, a bet). */
  sending: boolean;
}

/** A Betcha room: the lobby, then face-off after face-off (intro, bidding, bets, naming them, the result), then the standings. */
export default function Room({ code, name, onExit, movedBy }: Props) {
  const { room, you, status, error, notice, send, sending, leave, playHere, moved } = useRoom(code, name);
  useFollowMove(moved, room?.players.find((p) => p.id === you)?.name ?? name);
  const [showMoved, setShowMoved] = useState(!!movedBy);
  if (showMoved && room && room.phase !== "lobby") setShowMoved(false);
  const ending = useEnding(room?.faceoff);
  // Each new screen starts at the top (the race, held as it ends, is still the race's screen).
  useScrollToTopOn(room ? `${room.faceoff?.index ?? -1}:${ending ? "naming" : room.phase}` : null);
  useBetchaSounds(room, you);
  useMissSound(notice);
  const inRoom = !!room;
  useEffect(() => {
    if (inRoom) forgetLeftRoom("betcha:left");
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
    if (room.phase !== "lobby" && room.phase !== "over") rememberLeftRoom("betcha:left", room.code);
    leave();
    onExit();
  };
  const fo = room.faceoff;
  const ctx = fo ? { room, fo, you, isHost, send, sending } : null;

  return (
    <div className={styles.play}>
      {status === "reconnecting" && <Reconnecting onLeave={exit} />}
      {status === "replaced" && <Reconnecting onLeave={exit} onPlayHere={playHere} />}
      {room.phase === "lobby" && showMoved && movedBy && movedBy !== room.players.find((p) => p.id === you)?.name && (
        <MovedNote by={movedBy} game="betcha" />
      )}
      {room.phase === "lobby" && <Lobby room={room} you={you} isHost={isHost} send={send} />}
      {/* Each step slides in (keyed, so it plays again for each face-off's step). */}
      {ctx && room.phase !== "lobby" && room.phase !== "over" && (
        <div key={`${fo!.index}:${ending ? "naming" : stepOf(room.phase)}`} className={styles.step}>
          {room.phase === "intro" && <Intro {...ctx} />}
          {room.phase === "bidding" && <Bidding {...ctx} />}
          {room.phase === "betting" && <Betting {...ctx} />}
          {(room.phase === "naming" || ending) && <Naming {...ctx} notice={notice} ending={ending} />}
          {room.phase === "judging" && !ending && <Judging {...ctx} />}
          {room.phase === "result" && !ending && <Result {...ctx} />}
        </div>
      )}
      {room.phase === "over" && (
        <div className={styles.step}>
          <Over room={room} you={you} isHost={isHost} send={send} />
        </div>
      )}
      <div className={styles.roomFooter}>
        <span>
          Room <span className={styles.code}>{room.code}</span>
        </span>
        <span className={styles.footBtns}>
          <SoundToggle />
          <button className={`${ui.btn} ${ui.small}`} type="button" onClick={exit}>
            Leave room
          </button>
        </span>
      </div>
    </div>
  );
}

/**
 * Judging and the result share one step, so the result doesn't slide in again after the judging. (While the naming
 * ends, it's still the naming's step: the race stays put under "Time's up!".)
 */
const stepOf = (phase: RoomView["phase"]) => (phase === "judging" || phase === "result" ? "end" : phase);

// ── Little pieces ─────────────────────────────────────────────────────────

const colorOf = (p: PublicPlayer | undefined) => PLAYER_COLORS[p?.color ?? 0];

export function Dot({ player, big }: { player: PublicPlayer | undefined; big?: boolean }) {
  return (
    <span className={`${styles.dot} ${big ? styles.dotBig : ""}`} style={{ "--c": colorOf(player) } as CSSProperties} aria-hidden="true" />
  );
}

const player = (room: RoomView, id: string | null) => room.players.find((p) => p.id === id);
const nameOf = (room: RoomView, id: string | null) => player(room, id)?.name ?? "Someone";

/** Who's playing whom, with "Face-off 2 of 6" above. */
function VsBar({ room, fo, right }: { room: RoomView; fo: Faceoff; right?: ReactNode }) {
  const a = player(room, fo.a);
  const b = player(room, fo.b);
  return (
    <div className={styles.head}>
      <div className={styles.headTop}>
        <span className={styles.kicker}>
          Face-off {fo.index + 1} of {fo.count}
        </span>
        {right}
      </div>
      <div className={styles.vs}>
        <span className={styles.who}>
          <Dot player={a} />
          {a?.name}
        </span>
        <span className={styles.vsMark}>vs</span>
        <span className={`${styles.who} ${styles.whoRight}`}>
          <Dot player={b} />
          {b?.name}
        </span>
      </div>
    </div>
  );
}

/** The category, and how many are on the list, or for an open one, who judges it (`noJudge`: said elsewhere). */
function CategoryTitle({
  room,
  fo,
  you,
  small,
  noJudge,
}: {
  room: RoomView;
  fo: Faceoff;
  you: string;
  small?: boolean;
  noJudge?: boolean;
}) {
  return (
    <div>
      <h2 className={`${styles.category} ${small ? styles.categorySmall : ""}`}>{fo.category.title}</h2>
      <p className={styles.count}>
        {fo.category.total == null ? `Anything goes.${noJudge ? "" : ` ${judgeLine(room, fo, you)}`}` : `${fo.category.total} on the list`}
      </p>
    </div>
  );
}

/** Seconds left until `deadline`, and a bar that empties. */
function Clock({
  deadline,
  at,
  seconds,
  color,
  label,
}: {
  deadline: number | null;
  /** Stopped at this time, rather than now. */
  at?: number;
  seconds: number;
  color?: string;
  label?: ((s: number) => string) | false;
}) {
  const live = useNow(true);
  const now = at ?? live;
  const ms = Math.max(0, (deadline ?? now) - now);
  const s = Math.ceil(ms / 1000);
  return (
    <div className={`${styles.clock} ${s <= 3 ? styles.clockLow : ""}`}>
      {label !== false && <span>{label ? label(s) : `${s}s`}</span>}
      <span className={styles.bar} style={{ "--c": color ?? "var(--chalk)" } as CSSProperties}>
        <i style={{ width: `${Math.min(100, (100 * ms) / (seconds * 1000))}%` }} />
      </span>
    </div>
  );
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** A bid, as a ticket: "Ann says: Betcha I can name 9". Pops each time it goes up. */
function Ticket({ room, fo, you }: { room: RoomView; fo: Faceoff; you: string }) {
  if (!fo.bid) return null;
  const by = player(room, fo.bid.by);
  return (
    <div key={fo.bid.n} className={`${styles.ticket} ${styles.pop}`} style={{ "--c": colorOf(by) } as CSSProperties}>
      <span className={styles.say}>
        {by?.id === you ? "You say" : `${by?.name} says`}
        <small>Betcha I can name</small>
      </span>
      <span className={styles.ticketN}>{fo.bid.n}</span>
    </div>
  );
}

// ── Lobby ─────────────────────────────────────────────────────────────────

function Lobby({ room, you, isHost, send }: { room: RoomView; you: string; isHost: boolean; send: Send }) {
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}/betcha?room=${room.code}`;
  const host = room.players.find((p) => p.isHost);
  const set = (s: Partial<Settings>) => send({ type: "settings", settings: s });
  const tooFew = room.players.length < MIN_PLAYERS;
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
        current="betcha"
        isHost={isHost}
        tv={room.screens > 0}
        titleClass={`${styles.kicker} ${styles.cardKicker}`}
        name={
          <>
            Bet<span className={styles.cha}>cha</span>
          </>
        }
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
            <li key={p.id} className={`${styles.enterRow} ${p.connected ? "" : styles.away}`}>
              <span className={styles.rosterName}>
                <Dot player={p} />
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
              </span>
              {isHost && p.id !== you && <RemovePlayer name={p.name} onRemove={() => send({ type: "kick", playerId: p.id })} />}
            </li>
          ))}
        </ul>
      </section>

      <section className={ui.panel}>
        <div className={styles.settings}>
          <div>
            <span className={ui.label}>Rounds</span>
            <div className={ui.seg} role="group" aria-label="Rounds">
              {ROUND_COUNTS.map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={!isHost}
                  aria-pressed={room.settings.rounds === n}
                  onClick={() => set({ rounds: n })}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className={ui.label}>Time to name them</span>
            <div className={ui.seg} role="group" aria-label="Time to name them">
              {NAME_MINUTES.map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={!isHost}
                  aria-pressed={room.settings.minutes === m}
                  onClick={() => set({ minutes: m })}
                >
                  {m} min
                </button>
              ))}
            </div>
          </div>
        </div>
        <p className={ui.muted}>Everyone faces everyone once a round.</p>
        <div className={styles.startRow}>
          {isHost ? (
            <>
              <button className={`${ui.btn} ${ui.primary}`} type="button" disabled={tooFew} onClick={() => send({ type: "start" })}>
                Start game
              </button>
              {tooFew && <span className={ui.muted}>You need at least {MIN_PLAYERS} players.</span>}
            </>
          ) : (
            <span className={ui.muted}>Waiting for {host?.name ?? "the host"} to start the game…</span>
          )}
        </div>
      </section>
    </>
  );
}

// ── Intro: who's playing, then the category ───────────────────────────────

function Intro({ room, fo, you }: Ctx) {
  const a = player(room, fo.a);
  const b = player(room, fo.b);
  const sitting = room.players.length > 2 && fo.a !== you && fo.b !== you;
  return (
    <section className={`${ui.panel} ${styles.intro}`}>
      <span className={`${styles.kicker} ${styles.fadeIn}`}>
        Face-off {fo.index + 1} of {fo.count}
      </span>
      <div className={styles.slam}>
        <span className={`${styles.slamName} ${styles.slamLeft}`} style={{ "--c": colorOf(a) } as CSSProperties}>
          {fo.a === you ? "You" : a?.name}
        </span>
        <span className={styles.slamVs}>vs</span>
        <span className={`${styles.slamName} ${styles.slamRight}`} style={{ "--c": colorOf(b) } as CSSProperties}>
          {fo.b === you ? "You" : b?.name}
        </span>
      </div>
      <div className={styles.reveal}>
        <CategoryTitle room={room} fo={fo} you={you} />
      </div>
      <p className={`${styles.introNote} ${styles.revealLate}`}>
        {sitting ? "You're sitting this one out. Get a bet ready." : `${fo.a === you ? "You bid" : `${a?.name} bids`} first.`}
      </p>
    </section>
  );
}

// ── Bidding ───────────────────────────────────────────────────────────────

function Bidding({ room, fo, you, send, sending }: Ctx) {
  // Which button was pressed, so only it shows a spinner while the server answers.
  const [pressed, setPressed] = useState<"bid" | "prove" | null>(null);
  const press = (key: "bid" | "prove", msg: Parameters<Send>[0]) => {
    setPressed(key);
    send(msg);
  };
  const yours = fo.turn === you;
  const min = (fo.bid?.n ?? 0) + 1;
  const [n, setN] = useState(min);
  // A new bid from the other player: start from just above it.
  const [lastMin, setLastMin] = useState(min);
  if (lastMin !== min) {
    setLastMin(min);
    setN(min);
  }
  const other = fo.bid ? player(room, fo.bid.by) : null;
  const turn = player(room, fo.turn);
  const maxed = min > fo.maxBid;

  return (
    <section className={`${ui.panel} ${styles.stack}`}>
      <VsBar room={room} fo={fo} />
      <CategoryTitle room={room} fo={fo} you={you} />
      <Ticket room={room} fo={fo} you={you} />
      {yours ? (
        <div key={`turn${min}`} className={`${styles.yourTurn} ${styles.slideUp}`}>
          {!maxed && (
            <>
              <span className={styles.kicker}>{fo.bid ? "Raise to" : "Your bid"}</span>
              <div className={styles.stepper}>
                <button type="button" className={styles.pm} aria-label="Fewer" disabled={n <= min} onClick={() => setN(n - 1)}>
                  −
                </button>
                <span key={n} className={`${styles.big} ${styles.tick}`}>
                  {n}
                </span>
                <button type="button" className={styles.pm} aria-label="More" disabled={n >= fo.maxBid} onClick={() => setN(n + 1)}>
                  +
                </button>
              </div>
              <BusyButton
                className={`${ui.btn} ${ui.primary} ${styles.wide}`}
                type="button"
                busy={sending && pressed === "bid"}
                onClick={() => press("bid", { type: "bid", n })}
              >
                Betcha I can name {n}
              </BusyButton>
            </>
          )}
          {fo.bid && fo.bid.by !== you && (
            <BusyButton
              className={`${ui.btn} ${styles.prove} ${styles.wide}`}
              type="button"
              busy={sending && pressed === "prove"}
              onClick={() => press("prove", { type: "prove" })}
            >
              Prove it, {other?.name}!
            </BusyButton>
          )}
        </div>
      ) : (
        <p className={styles.waiting}>
          <Dot player={turn} />
          {turn?.name} is thinking…
        </p>
      )}
      <Clock deadline={fo.deadline} seconds={BID_SECONDS} color={colorOf(turn)} />
      {yours && <p className={styles.small}>Out of time: {fo.bid ? "it's a Prove it." : "you bid 1."}</p>}
    </section>
  );
}

// ── Betting (the players sitting out) ─────────────────────────────────────

/** "Bob: Prove it!", across the top, as the bidding ends. */
function ProveBanner({ room, fo }: { room: RoomView; fo: Faceoff }) {
  return (
    <div className={styles.banner} style={{ "--c": colorOf(player(room, fo.caller)) } as CSSProperties}>
      <span>{nameOf(room, fo.caller)}:</span> “Prove it!”
    </div>
  );
}

function Betting({ room, fo, you, send, sending }: Ctx) {
  // Which bet was pressed, so only it shows a spinner while the server answers.
  const [pressed, setPressed] = useState<boolean | null | undefined>(undefined);
  const bet = (makes: boolean | null) => {
    setPressed(makes);
    send({ type: "bet", makes });
  };
  const namer = nameOf(room, fo.namer);
  const bid = fo.bid!.n;
  const mine = fo.bets.find((b) => b.playerId === you);
  const watching = room.players.filter((p) => p.id !== fo.a && p.id !== fo.b);
  const betting = fo.a !== you && fo.b !== you;
  return (
    <section className={`${ui.panel} ${styles.stack}`}>
      <ProveBanner room={room} fo={fo} />
      <VsBar room={room} fo={fo} />
      <CategoryTitle room={room} fo={fo} you={you} small />
      <Ticket room={room} fo={fo} you={you} />
      {betting && !mine && (
        <div className={`${styles.betCard} ${styles.slideUp}`}>
          <h3>
            Will {namer} name {bid}?
          </h3>
          <div className={styles.two}>
            <BusyButton className={`${ui.btn} ${styles.grape}`} type="button" busy={sending && pressed === true} onClick={() => bet(true)}>
              Betcha {namer} does
            </BusyButton>
            <BusyButton
              className={`${ui.btn} ${styles.grape}`}
              type="button"
              busy={sending && pressed === false}
              onClick={() => bet(false)}
            >
              Betcha {namer} doesn't
            </BusyButton>
          </div>
          <p className={styles.small}>
            Right +{BET_POINTS} · wrong −{BET_POINTS}
          </p>
          <BusyButton className={`${ui.btn} ${styles.wide}`} type="button" busy={sending && pressed === null} onClick={() => bet(null)}>
            No bet
          </BusyButton>
        </div>
      )}
      {mine && <YourBet room={room} fo={fo} you={you} />}
      {!betting && (
        <p className={styles.waiting}>
          {watching.map((p) => p.name).join(" and ")} {watching.length > 1 ? "are" : "is"} betting…
        </p>
      )}
      <p className={styles.small}>
        {watching.filter((p) => fo.bets.some((b) => b.playerId === p.id)).length} of {watching.length} in
      </p>
      <Clock deadline={fo.deadline} seconds={BET_SECONDS} color="var(--grape)" />
    </section>
  );
}

function YourBet({ room, fo, you }: { room: RoomView; fo: Faceoff; you: string }) {
  const mine = fo.bets.find((b) => b.playerId === you);
  if (!mine) return null;
  const namer = nameOf(room, fo.namer);
  return (
    <div className={`${styles.placed} ${styles.pop}`}>
      {mine.makes == null ? (
        "No bet"
      ) : (
        <>
          <span className={styles.chip}>±{BET_POINTS}</span>You bet {namer} {mine.makes ? "makes it" : "doesn't"}
        </>
      )}
    </div>
  );
}

// ── Naming them ───────────────────────────────────────────────────────────

function Naming({ room, fo, you, isHost, send, sending, notice, ending }: Ctx & { notice: Notice; ending: string | null }) {
  const now = useNow(true);
  const started = !!ending || (fo.startsAt != null && now >= fo.startsAt);
  useGoSound(started, room.screens === 0);
  if (!started) return <Countdown room={room} fo={fo} left={Math.ceil(((fo.startsAt ?? now) - now) / 1000)} />;
  return <Race room={room} fo={fo} you={you} send={send} sending={sending} notice={notice} isHost={isHost} ending={ending} />;
}

/** The 3-2-1: whoever's naming them, and how many, with each number pulsing in. */
function Countdown({ room, fo, left }: { room: RoomView; fo: Faceoff; left: number }) {
  const namer = player(room, fo.namer);
  const n = Math.max(1, Math.min(3, left));
  return (
    <section className={`${ui.panel} ${styles.countdown}`}>
      {fo.caller && <ProveBanner room={room} fo={fo} />}
      <p className={styles.waiting}>
        <Dot player={namer} />
        {namer?.name} names {fo.bid?.n}
      </p>
      <h2 className={styles.category}>{fo.category.title}</h2>
      <div key={n} className={styles.countN} style={{ "--c": colorOf(namer) } as CSSProperties} aria-live="polite">
        {n}
      </div>
    </section>
  );
}

/**
 * The race to name them. As it ends (`ending`: "Got 'em!", "Time's up!"), it stays up for a moment, stopped, with the
 * last answer in and the words stamped over it, so everyone sees how it finished.
 */
function Race({ room, fo, you, send, notice, ending }: Ctx & { notice: Notice; ending: string | null }) {
  const namer = player(room, fo.namer);
  const mine = fo.namer === you;
  const bid = fo.bid!.n;
  const open = fo.category.total == null;
  // The count is only the answers sure to count. An open category's others wait on the judge (their pips come next)
  // or were ruled out.
  const sure = open ? fo.marks.filter((m) => m === true).length : fo.named.length;
  const waiting = open ? fo.marks.filter((m) => m === null).length : 0;
  const ruledOut = open ? fo.marks.filter((m) => m === false).length : 0;
  const judging = open && fo.judge === you && !mine;
  // Waiting on the judge first, then ruled out, then the ones that count; each newest first.
  const rank = (i: number) => (fo.marks[i] === null ? 0 : fo.marks[i] === false ? 1 : 2);
  const order = fo.named.map((_, i) => i).sort((x, y) => (open ? rank(x) - rank(y) : 0) || y - x);
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useKeepTopAboveKeyboard(input, mine && !ending);
  useEffect(() => {
    if (mine) input.current?.focus();
  }, [mine]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    send({ type: "answer", text: text.trim() });
    setText("");
    input.current?.focus();
  };
  // Once it's over, the clock stops where it was (the deadline is gone by then).
  const [kept, setKept] = useState(fo.deadline);
  if (!ending && kept !== fo.deadline) setKept(fo.deadline);
  const deadline = ending ? kept : fo.deadline;
  const live = useNow(true);
  const now = ending ? (fo.endedAt ?? live) : live;
  const left = Math.ceil(Math.max(0, (deadline ?? now) - now) / 1000);
  const showNotice = mine && !ending && notice && now - notice.at < 2500 ? notice : null;
  // The answer that did it, when they named enough.
  const winning = ending && fo.result?.early && fo.result.made ? fo.named.length - 1 : -1;
  const c = { "--c": colorOf(namer) } as CSSProperties;

  return (
    <section className={`${ui.panel} ${styles.stack} ${styles.goIn} ${ending ? styles.held : ""}`} style={c}>
      {ending && (
        <div className={styles.heldStamp} role="status">
          <span>{ending}</span>
        </div>
      )}
      <div className={styles.headTop}>
        <span className={styles.who}>
          <Dot player={namer} />
          {mine ? "Prove it!" : `${namer?.name} is proving it`}
        </span>
        {/* Up here, so the phone's keyboard never hides it. */}
        <span className={`${styles.timeLeft} ${left <= 10 ? styles.clockLow : ""}`} role="timer">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="13" r="8" />
            <path d="M12 9v4l2.5 2M10 2h4" />
          </svg>
          {mmss(left)}
        </span>
      </div>
      <Clock deadline={deadline} at={ending ? now : undefined} seconds={room.settings.minutes * 60} color={colorOf(namer)} label={false} />
      <div>
        <h2 className={`${styles.category} ${styles.categorySmall}`}>{fo.category.title}</h2>
        {open && <p className={styles.count}>{judgeLine(room, fo, you)}</p>}
      </div>
      <div className={styles.progress}>
        <span key={sure} className={`${styles.got} ${sure ? styles.tick : ""}`}>
          {sure}
        </span>
        <span className={styles.of}>/ {bid}</span>
      </div>
      {bid <= 30 && (
        <div className={styles.pips} aria-hidden="true">
          {Array.from({ length: bid }, (_, i) => (
            <i key={i} className={i < sure ? styles.pipOn : i < sure + waiting ? styles.pipReview : ""}>
              {i >= sure && i < sure + waiting && "?"}
            </i>
          ))}
        </div>
      )}
      {mine && (
        <form className={styles.answerRow} onSubmit={submit}>
          <input
            ref={input}
            // iPhones offer contacts above the keyboard even with autoComplete off, but not for a field named like a search box.
            name="search-guess"
            className={ui.input}
            disabled={!!ending}
            value={text}
            maxLength={ANSWER_MAX_CHARS}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="words"
            spellCheck={false}
            enterKeyHint="send"
            aria-label="Name one"
            placeholder="Name one…"
            onChange={(e) => setText(e.target.value)}
          />
          {/* Tapping it doesn't take the focus from the box, so the phone's keyboard stays up for the next one. */}
          <button className={`${ui.btn} ${ui.primary}`} type="submit" disabled={!!ending} onMouseDown={(e) => e.preventDefault()}>
            Enter
          </button>
        </form>
      )}
      {showNotice && (
        <div key={showNotice.at} className={styles.toast} role="status">
          {showNotice.message}
        </div>
      )}
      {waiting > 0 && !judging && !ending && (
        <p className={styles.waitLine}>
          {waiting} for {nameOf(room, fo.judge)} to check
        </p>
      )}
      {judging && waiting > 0 && !ending && (
        <div className={styles.tray}>
          <p className={styles.trayHead}>Rule now, or wait for the end</p>
          <ul className={styles.judgeRows}>
            {order
              .filter((i) => fo.marks[i] === null)
              .map((i) => (
                <li key={fo.named[i]} className={styles.judgeRow}>
                  <span className={styles.judgeName}>{fo.named[i]}</span>
                  <span className={styles.judgePair}>
                    {([true, false] as const).map((counts) => (
                      <button
                        key={String(counts)}
                        className={styles.judgeBtn}
                        type="button"
                        aria-label={`${fo.named[i]} ${counts ? "counts" : "doesn't count"}`}
                        onClick={() => send({ type: "mark", index: i, counts })}
                      >
                        {counts ? "✓" : "✗"}
                      </button>
                    ))}
                  </span>
                </li>
              ))}
          </ul>
        </div>
      )}
      {fo.named.length > 0 && (
        <div className={styles.chips}>
          {order.map((i) => {
            const mark = fo.marks[i];
            return (
              <span
                key={fo.named[i]}
                className={`${styles.chipIn} ${i === fo.named.length - 1 ? styles.chipNew : ""} ${i === winning ? styles.chipLast : ""} ${
                  mark === null ? styles.chipReview : mark === false ? styles.chipOut : styles.chipYes
                }`}
              >
                {mark !== null && <span aria-hidden="true">{mark ? "✓ " : "✗ "}</span>}
                {fo.named[i]}
                {mark === null && (
                  <>
                    <span aria-hidden="true"> ?</span>
                    <span className={ui.srOnly}> (for the judge)</span>
                  </>
                )}
                {mark === false && <span className={ui.srOnly}> (ruled out)</span>}
              </span>
            );
          })}
        </div>
      )}
      {mine && open && !ending && fo.named.length - ruledOut >= bid && (
        <button className={`${ui.btn} ${ui.primary} ${styles.wide} ${styles.slideUp}`} type="button" onClick={() => send({ type: "done" })}>
          I'm done
        </button>
      )}
      <YourBet room={room} fo={fo} you={you} />
    </section>
  );
}

// ── The end of a face-off: "Time's up!", judging, the result ─────────────

/** For a moment as the naming ends, what to stamp over the race ("Time's up!", or "Got 'em!" when they named enough). */
function useEnding(fo: Faceoff | null | undefined): string | null {
  const now = useNow(true);
  if (fo?.endedAt == null || now - fo.endedAt >= ENDING_MS) return null;
  return endingText(fo);
}

function Judging({ room, fo, you, send }: Ctx) {
  // The ones to decide (not on our list) go first. Fixed when judging starts, so a row doesn't jump when it's tapped.
  const [order] = useState(() => fo.named.map((_, i) => i).sort((x, y) => +(fo.marks[x] === true) - +(fo.marks[y] === true)));
  const judge = fo.judge === you;
  const counted = fo.marks.filter((m) => m === true).length;
  const left = fo.marks.filter((m) => m === null).length;
  const bid = fo.bid!.n;
  return (
    <section className={`${ui.panel} ${styles.stack} ${styles.goIn}`}>
      <VsBar room={room} fo={fo} />
      <CategoryTitle room={room} fo={fo} you={you} small noJudge />
      <p className={styles.judgeHead}>
        <Dot player={player(room, fo.judge)} />
        {judge ? "You're the judge" : `${nameOf(room, fo.judge)} is judging…`}
      </p>
      <ul className={styles.judgeRows}>
        {order.map((i) => {
          const mark = fo.marks[i];
          return (
            <li key={i} className={`${styles.judgeRow} ${mark === null ? styles.undecided : ""} ${mark === false ? styles.out : ""}`}>
              <span className={styles.judgeName}>{fo.named[i]}</span>
              <span className={styles.judgePair}>
                {(["yes", "no"] as const).map((k) => {
                  const counts = k === "yes";
                  const on = mark === counts;
                  const cls = `${styles.judgeBtn} ${on ? (counts ? styles.yes : styles.no) : ""}`;
                  const label = `${fo.named[i]} ${counts ? "counts" : "doesn't count"}`;
                  return judge ? (
                    <button
                      key={k}
                      type="button"
                      className={cls}
                      aria-label={label}
                      aria-pressed={on}
                      onClick={() => send({ type: "mark", index: i, counts })}
                    >
                      {counts ? "✓" : "✗"}
                    </button>
                  ) : (
                    <span key={k} className={cls} aria-hidden={!on}>
                      {counts ? "✓" : "✗"}
                    </span>
                  );
                })}
              </span>
            </li>
          );
        })}
      </ul>
      <div className={styles.judgeFoot}>
        <p className={styles.tally}>
          <b className={counted >= bid ? styles.good : styles.bad}>{counted}</b> counted, needs {bid}
        </p>
        {judge && (
          <button
            className={`${ui.btn} ${ui.primary} ${styles.wide}`}
            type="button"
            disabled={left > 0}
            onClick={() => send({ type: "judged" })}
          >
            {left > 0 ? `${left} left to decide` : "Done judging"}
          </button>
        )}
      </div>
    </section>
  );
}

/** How long the host waits past the TV's stamp for it to say it's done, before Next comes on anyway. */
const TV_LATE_MS = 5_000;

function useTvDone(room: RoomView): boolean {
  const tv = room.screens > 0;
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!tv) return;
    const id = setTimeout(() => setLate(true), TV_RESULT_MS + TV_LATE_MS);
    return () => clearTimeout(id);
  }, [tv]);
  return !tv || room.revealDone || late;
}

function Result({ room, fo, you, isHost, send }: Ctx) {
  const tvDone = useTvDone(room);
  const r = fo.result!;
  const namer = player(room, fo.namer);
  const winner = player(room, r.winner);
  const bid = fo.bid!.n;
  const last = fo.index + 1 >= fo.count;
  const next = room.schedule[fo.index + 1];
  const host = room.players.find((p) => p.isHost);
  const watchers = room.players.filter((p) => p.id !== fo.a && p.id !== fo.b);
  const line = `${namer?.id === you ? "You" : namer?.name} ${namedLine(r.got, bid)}${r.made ? "" : `. ${winner?.id === you ? "You" : winner?.name} called it!`}`;

  return (
    <>
      <section className={`${ui.panel} ${styles.stack} ${styles.goIn}`}>
        <VsBar room={room} fo={fo} />
        <div className={`${styles.verdict} ${r.made ? "" : styles.fail}`}>
          <span className={styles.stamp}>{r.made ? "Proved it" : "All talk"}</span>
          <p>{line}</p>
        </div>
        <ul className={styles.lines}>
          <li style={{ animationDelay: "0.55s" }}>
            <span className={styles.who}>
              <Dot player={winner} />
              {winner?.name}
            </span>
            <span className={styles.plus}>+{bid}</span>
          </li>
          {watchers.map((p, i) => {
            const bet = r.bets.find((b) => b.playerId === p.id);
            return (
              <li key={p.id} style={{ animationDelay: `${0.7 + i * 0.12}s` }}>
                <span className={styles.who}>
                  <Dot player={p} />
                  {bet ? `${p.name}'s bet` : p.name}
                </span>
                {bet ? (
                  <span className={bet.points > 0 ? styles.plus : styles.minus}>
                    {bet.points > 0 ? `+${bet.points}` : `−${-bet.points}`}
                  </span>
                ) : (
                  <span className={ui.muted}>No bet</span>
                )}
              </li>
            );
          })}
        </ul>
        {fo.named.length > 0 && (
          <div className={styles.missed} style={{ "--c": colorOf(namer) } as CSSProperties}>
            <span className={styles.kicker}>Named</span>
            <div className={styles.chips}>
              {fo.named.map((a, i) => {
                const out = fo.marks[i] === false;
                return (
                  <span
                    key={a}
                    className={`${styles.chipIn} ${out ? styles.chipOut : styles.chipYes} ${r.early && r.made && i === fo.named.length - 1 ? styles.chipLast : ""}`}
                  >
                    <span aria-hidden="true">{out ? "✗ " : "✓ "}</span>
                    {a}
                    {out && <span className={ui.srOnly}> (ruled out)</span>}
                  </span>
                );
              })}
            </div>
          </div>
        )}
        {r.missed.length > 0 && (
          <div className={styles.missed}>
            <span className={styles.kicker}>Missed</span>
            <div className={styles.chips}>
              {r.missed.slice(0, 12).map((m) => (
                <span key={m} className={styles.chipMiss}>
                  {m}
                </span>
              ))}
              {r.missed.length > 12 && <span className={styles.chipMiss}>+{r.missed.length - 12}</span>}
            </div>
          </div>
        )}
        <div className={styles.startRow}>
          {isHost ? (
            <button
              className={`${ui.btn} ${ui.primary} ${styles.wide}`}
              type="button"
              disabled={!tvDone}
              onClick={() => send({ type: "next" })}
            >
              {last || !next ? "See final standings" : `Next: ${nameOf(room, next.a)} vs ${nameOf(room, next.b)}`}
            </button>
          ) : (
            <span className={ui.muted}>Waiting for {host?.name ?? "the host"} to go on…</span>
          )}
        </div>
      </section>
      <Standings room={room} you={you} title="Standings" />
    </>
  );
}

// ── The end ───────────────────────────────────────────────────────────────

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
            <li key={p.id} style={{ animationDelay: `${0.15 + i * 0.1}s` }}>
              <span className={styles.place}>{place + 1}</span>
              <Dot player={p} />
              <span>
                {p.name}
                {p.id === you && " (you)"}
                <small>{statsLine(p)}</small>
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
      <section className={`${ui.panel} ${styles.center}`}>
        <h2 className={`${styles.category} ${styles.winner}`}>
          {!top || top.score <= 0 ? "Game over!" : tie ? "It's a tie! 🎉" : `${top.id === you ? "You win" : `${top.name} wins`}! 🎉`}
        </h2>
        <div className={`${styles.startRow} ${styles.centerRow}`}>
          {isHost ? (
            <>
              <button
                className={`${ui.btn} ${ui.primary}`}
                type="button"
                disabled={room.players.length < MIN_PLAYERS}
                onClick={() => send({ type: "playAgain" })}
              >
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
    </>
  );
}
