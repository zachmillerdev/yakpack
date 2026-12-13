import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router";
import { PLAYER_COLORS, type JoinError, type PublicPlayer, type RoomView, type Settings } from "../protocol";
import { ANSWER_SECONDS, MAX_PLAYERS, ROUND_COUNTS, TIERS, tierOfPoints } from "../settings";
import { getCategory, noteOf } from "../categories";
import { loadAnimals, type Animals } from "../animals";
import { useRoom } from "../lib/useRoom";
import { missText, useNow } from "../lib/guess";
import { loadSeen, rememberSeen } from "../lib/seen";
import { FAST, places, revealMs, sharedCounts, useReveal } from "../lib/reveal";
import { forgetLeftRoom, rememberLeftRoom } from "../../../lib/rooms/tickets";
import { useScrollToTopOn } from "../../../lib/rooms/useScrollToTopOn";
import Reconnecting from "../../ballpark/components/Reconnecting";
import SoundToggle from "../../ballpark/components/SoundToggle";
import { useTicks } from "../../ballpark/lib/useSounds";
import { play } from "../../../lib/sound";
import { GameSwitch, MovedNote, useFollowMove } from "../../../lib/rooms/GameSwitch";
import YourName, { RemovePlayer } from "../../../lib/rooms/YourName";
import { TvCard, TvIcon } from "../../../lib/rooms/tv/TvCard";
import HostCrown from "../../../lib/rooms/HostCrown";
import RoomCode from "../../../lib/rooms/RoomCode";
import PlayingCard from "./PlayingCard";
import { CategoryCard } from "./RoundParts";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Wildcard.module.css";
import r from "./Room.module.css";
import { focusOnLoad } from "../../../lib/focusOnLoad";

const JOIN_ERROR_MESSAGES: Record<JoinError, string> = {
  no_room: "There's no room with that code. Check the code and try again.",
  room_full: `That room is full (${MAX_PLAYERS} players).`,
  game_in_progress: "That room's game has already started.",
  kicked: "The host removed you from the room.",
};

type Send = ReturnType<typeof useRoom>["send"];

/** The last seconds of a round tick, while you're still to answer. */
const FINAL_SECONDS = 5;
/** How long the host waits past the TV's reveal for it to say it's done, before the standings come on anyway. */
const TV_LATE_MS = 5_000;

interface Props {
  code: string;
  name: string;
  /** Back to the home screen, with a message if joining failed. */
  onExit: (message?: string) => void;
  /** Arrived from a room that switched to this game: who switched (see GameSwitch.tsx). */
  movedBy?: string;
}

/** A room with friends: the lobby, then a category a round (everyone names an animal), its reveal, and the standings. */
export default function Room({ code, name, onExit, movedBy }: Props) {
  const { room, you, status, error, send, leave, playHere, moved } = useRoom(code, name);
  useFollowMove(moved, room?.players.find((p) => p.id === you)?.name ?? name);
  const [showMoved, setShowMoved] = useState(!!movedBy);
  if (showMoved && room && room.phase !== "lobby") setShowMoved(false);
  // A new screen opens at the top, and so does locking in your answer.
  const lockedIn = !!room?.players.find((p) => p.id === you)?.answered;
  useScrollToTopOn(room ? `${room.phase}:${room.index}:${lockedIn}` : null);
  // What you've played lately, for the room to pick others; and each round's category, once it's played.
  const connected = status === "open" && !!you;
  useEffect(() => {
    if (connected) send({ type: "seen", ids: loadSeen() });
  }, [connected, send]);
  const playing = room?.phase === "round" ? room.category : null;
  useEffect(() => {
    if (playing) rememberSeen(playing);
  }, [playing]);
  // The animal list, fetched while the lobby's open, so the first round can judge answers straight away.
  const [animals, setAnimals] = useState<Animals | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    loadAnimals().then(
      (a) => !cancelled && setAnimals(a),
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, []);
  const inRoom = !!room;
  useEffect(() => {
    if (inRoom) forgetLeftRoom("wildcard:left");
  }, [inRoom]);
  useEffect(() => {
    if (error) onExit(JOIN_ERROR_MESSAGES[error]);
  }, [error, onExit]);
  useWinnerSound(room);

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
    if (room.phase === "round" || room.phase === "reveal") rememberLeftRoom("wildcard:left", room.code);
    leave();
    onExit();
  };

  return (
    <>
      {status === "reconnecting" && <Reconnecting onLeave={exit} />}
      {status === "replaced" && <Reconnecting onLeave={exit} onPlayHere={playHere} />}
      {room.phase === "lobby" && showMoved && movedBy && movedBy !== room.players.find((p) => p.id === you)?.name && (
        <MovedNote by={movedBy} game="wildcard" />
      )}
      {room.phase === "lobby" && <Lobby room={room} you={you} isHost={isHost} send={send} />}
      {/* A round and its reveal: one column down the middle on desktop, like the Daily hand. */}
      {(room.phase === "round" || room.phase === "reveal") && (
        <div className={r.play}>
          {room.phase === "round" ? (
            <Round key={room.index} room={room} you={you} send={send} animals={animals} failed={failed} />
          ) : (
            <Reveal key={room.index} room={room} you={you} isHost={isHost} send={send} />
          )}
        </div>
      )}
      {room.phase === "over" && <Over room={room} you={you} isHost={isHost} send={send} />}
      <div className={r.footer}>
        <span>
          Room <b className={r.code}>{room.code}</b>
        </span>
        <span className={r.footerRight}>
          <SoundToggle className={r.ghost} />
          <button className={`${ui.btn} ${r.ghost} ${r.small}`} type="button" onClick={exit}>
            Leave room
          </button>
        </span>
      </div>
    </>
  );
}

/** The winner's chord as the final standings come up (without a TV: then the TV plays it). */
function useWinnerSound(room: RoomView | null): void {
  const phase = useRef(room?.phase);
  useEffect(() => {
    const before = phase.current;
    phase.current = room?.phase;
    if (room?.phase === "over" && before && before !== "over" && room.screens === 0) play("winner");
  }, [room?.phase, room?.screens]);
}

const Dot = ({ player }: { player?: PublicPlayer }) => (
  <i className={r.dot} style={{ background: PLAYER_COLORS[(player?.color ?? 0) % PLAYER_COLORS.length] }} aria-hidden="true" />
);

// ── Lobby ─────────────────────────────────────────────────────────────────

function Lobby({ room, you, isHost, send }: { room: RoomView; you: string; isHost: boolean; send: Send }) {
  const host = room.players.find((p) => p.isHost);
  const set = (s: Partial<Settings>) => send({ type: "settings", settings: s });
  return (
    <>
      <GameSwitch
        current="wildcard"
        isHost={isHost}
        tv={room.screens > 0}
        titleClass={styles.kicker}
        onSwitch={(game) => send({ type: "switchGame", game })}
      />
      <section className={ui.panel}>
        <RoomCode code={room.code} slug="wildcard" gameName="Wildcard" labelClass={ui.label} codeClass={r.bigCode} />
        <TvCard screens={room.screens} isHost={isHost} onDrop={() => send({ type: "dropScreens" })} />
      </section>

      <section className={ui.panel}>
        <span className={ui.label}>
          Players ({room.players.length}/{MAX_PLAYERS})
        </span>
        <ul className={r.roster}>
          {room.players.map((p) => (
            <li key={p.id} className={`${p.id === you ? r.you : ""} ${p.connected ? "" : r.away}`}>
              <Dot player={p} />
              {p.id === you ? (
                <YourName
                  name={p.name}
                  tags={p.isHost && <HostCrown />}
                  others={room.players.filter((o) => o.id !== you).map((o) => o.name)}
                  onRename={(name) => send({ type: "rename", name })}
                />
              ) : (
                <span className={r.rosterName}>
                  {p.name}
                  {p.isHost && <HostCrown />}
                  {!p.connected && <span className={r.tag}>Away</span>}
                </span>
              )}
              {isHost && p.id !== you && <RemovePlayer name={p.name} onRemove={() => send({ type: "kick", playerId: p.id })} />}
            </li>
          ))}
        </ul>
      </section>

      <section className={ui.panel}>
        <div className={r.settings}>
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
        <div className={r.startRow}>
          {isHost ? (
            <button className={`${ui.btn} ${ui.primary}`} type="button" onClick={() => send({ type: "start" })}>
              Start game
            </button>
          ) : (
            <span className={ui.muted}>Waiting for {host?.name ?? "the host"} to start the game…</span>
          )}
        </div>
      </section>
    </>
  );
}

// ── A round ───────────────────────────────────────────────────────────────

/** "Round 2 of 5" and the category, on the felt. */
function RoundHead({ room }: { room: RoomView }) {
  const category = room.category ? getCategory(room.category) : undefined;
  return (
    <div className={r.head}>
      <span className={r.kicker}>
        Round {room.index + 1} of {room.count}
      </span>
      <h2 className={r.title}>{category?.title ?? "A new category"}</h2>
    </div>
  );
}

/** Everyone's place at the table: you first, then the others in the order they joined. */
function seats(room: RoomView, you: string): PublicPlayer[] {
  return [...room.players].sort((a, b) => (a.id === you ? -1 : b.id === you ? 1 : 0));
}

function Round({
  room,
  you,
  send,
  animals,
  failed,
}: {
  room: RoomView;
  you: string;
  send: Send;
  animals: Animals | null;
  failed: boolean;
}) {
  const categoryId = room.category!;
  const category = getCategory(categoryId);
  const note = category && noteOf(category);
  const timed = room.deadline != null;
  const now = useNow(timed);
  const left = room.deadline ? Math.max(0, Math.ceil((room.deadline - now) / 1000)) : null;
  const answered = !!room.players.find((p) => p.id === you)?.answered;
  // Your locked-in animal (the room doesn't send it back until the reveal).
  const [mine, setMine] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [miss, setMiss] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const timeUp = left === 0;
  useTicks(left, left != null && left <= FINAL_SECONDS && !answered && room.screens === 0);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!animals || answered || mine || !typed.trim()) return;
    const g = animals.judge(typed, categoryId);
    if (g.result !== "counted") {
      setMiss(missText(g));
      setShake((n) => n + 1);
      return;
    }
    setMine(g.animal.name);
    play("lockIn");
    send({ type: "answer", animal: g.animal.id, name: g.animal.name, points: g.points, suit: g.animal.suit });
  };

  const players = room.players.filter((p) => p.connected || p.answered);
  const inCount = players.filter((p) => p.answered).length;
  const lockedIn = mine ?? (answered ? "Your answer" : null);

  return (
    <>
      <div className={`${styles.stage} ${styles.stageStrip}`}>
        <CategoryCard
          strip
          kicker={`Round ${room.index + 1} of ${room.count} · Name an animal`}
          title={category?.title}
          note={lockedIn ? null : note}
          left={left}
          seconds={room.settings.seconds}
        />
        <div className={styles.side}>
          {lockedIn ? (
            <div className={r.locked}>
              <span className={r.lockedKicker}>Locked in</span>
              <b className={r.lockedName}>{lockedIn}</b>
              <span className={r.lockedNote}>Hidden until the round ends</span>
            </div>
          ) : timeUp ? (
            <div className={r.locked}>
              <b className={r.lockedName}>Time's up</b>
            </div>
          ) : !animals ? (
            <p className={ui.muted}>{failed ? "Couldn't load the animals. Check your connection." : "Shuffling the deck…"}</p>
          ) : (
            <>
              <form className={styles.answerRow} onSubmit={submit}>
                <input
                  key={shake}
                  className={`${styles.input} ${miss ? styles.wrong : ""}`}
                  value={typed}
                  onChange={(e) => {
                    setTyped(e.target.value);
                    setMiss(null);
                  }}
                  // Not "name" in its label: browsers took it for a person's name and offered to fill it in.
                  aria-label={`An animal: ${category?.title}`}
                  name="animal"
                  placeholder="Type an animal"
                  autoComplete="off"
                  data-1p-ignore
                  data-lpignore="true"
                  data-form-type="other"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="go"
                  autoFocus
                />
                <button className={`${ui.btn} ${ui.primary}`} type="submit" disabled={!typed.trim()}>
                  Lock in
                </button>
              </form>
              <p className={styles.miss} role="status">
                {miss}
              </p>
            </>
          )}
        </div>
      </div>
      {room.screens > 0 ? (
        <p className={r.watchTv}>
          <TvIcon />
          Watch the TV for the reveal
        </p>
      ) : room.players.length === 1 ? null : (
        <>
          <span className={`${r.kicker} ${r.count}`}>
            {inCount} of {players.length} locked in
          </span>
          <div className={r.table}>
            {seats(room, you)
              .filter((p) => p.connected || p.answered)
              .map((p) => (
                <Seat key={p.id} player={p} you={you}>
                  {p.answered ? (
                    <PlayingCard state="faceDown" name="✓" foot="" className={r.check} />
                  ) : (
                    <div className={`${styles.card} ${r.thinking}`}>Thinking…</div>
                  )}
                </Seat>
              ))}
          </div>
        </>
      )}
    </>
  );
}

/** A player's place at the table: their card, then their name (and score) under it. */
function Seat({
  player,
  you,
  score,
  named = true,
  children,
}: {
  player: PublicPlayer;
  you: string;
  score?: ReactNode;
  /** Off when you're playing alone: it can only be you. */
  named?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={r.seat}>
      {children}
      {named && (
        <span className={r.seatName}>
          <Dot player={player} />
          <span>{player.id === you ? "You" : player.name}</span>
        </span>
      )}
      {score != null && <span className={r.seatScore}>{score}</span>}
    </div>
  );
}

// ── The reveal ────────────────────────────────────────────────────────────

/** With a TV: false until the TV has finished its reveal (or should have, a while ago: it's gone, say). */
function useTvDone(room: RoomView): boolean {
  const tv = room.screens > 0;
  const [late, setLate] = useState(false);
  const [ms] = useState(() => revealMs(room.answers));
  useEffect(() => {
    if (!tv) return;
    const id = setTimeout(() => setLate(true), ms + TV_LATE_MS);
    return () => clearTimeout(id);
  }, [tv, ms]);
  return !tv || room.revealDone || room.revealSkipped || late;
}

function Reveal({ room, you, isHost, send }: { room: RoomView; you: string; isHost: boolean; send: Send }) {
  const tv = room.screens > 0;
  const tvDone = useTvDone(room);
  // Without a TV, each phone plays the reveal (and its sounds); with one, phones wait for it.
  const reveal = useReveal(room, !tv);
  // Without a TV, the cards stay up until you go on to the standings.
  const [toStandings, setToStandings] = useState(false);
  const done = tv ? tvDone : toStandings;
  const host = room.players.find((p) => p.isHost);
  const last = room.index + 1 >= room.count;
  // Playing alone, there's nobody to stand against: straight on to the next round.
  const solo = room.players.length === 1;

  if (!done)
    return (
      <>
        <RoundHead room={room} />
        {tv ? (
          <p className={r.watchTv}>
            <TvIcon />
            Watch the TV
          </p>
        ) : (
          <>
            <CardTable room={room} you={you} flipped={reveal.flipped} latest={reveal.latest} />
            {reveal.allFlipped &&
              (solo && isHost ? (
                <button
                  className={`${ui.btn} ${ui.primary} ${r.wide}`}
                  type="button"
                  onClick={() => send({ type: "next" })}
                  autoFocus={focusOnLoad()}
                >
                  {last ? "See the winner" : "Next round"}
                </button>
              ) : (
                <button
                  className={`${ui.btn} ${ui.primary} ${r.wide}`}
                  type="button"
                  onClick={() => setToStandings(true)}
                  autoFocus={focusOnLoad()}
                >
                  See standings
                </button>
              ))}
          </>
        )}
      </>
    );

  return (
    <>
      <RoundHead room={room} />
      <Standings room={room} you={you} title="Standings" answers />
      {isHost ? (
        <button
          className={`${ui.btn} ${ui.primary} ${r.wide}`}
          type="button"
          onClick={() => send({ type: "next" })}
          autoFocus={focusOnLoad()}
        >
          {last ? "See the winner" : "Next round"}
        </button>
      ) : (
        <p className={r.waiting}>Waiting for {host?.name ?? "the host"} to go on…</p>
      )}
    </>
  );
}

/** The round's cards, face down until each flips, with each player's score under theirs. */
export function CardTable({
  room,
  you,
  flipped,
  latest,
  big = false,
}: {
  room: RoomView;
  you: string;
  flipped: Set<string>;
  latest: string[];
  big?: boolean;
}) {
  const shared = sharedCounts(room.answers);
  const answers = new Map(room.answers.map((a) => [a.playerId, a]));
  const order = big ? room.players : seats(room, you);
  return (
    <div className={`${r.table} ${big ? r.tvTable : ""}`}>
      {order.map((p) => {
        const a = answers.get(p.id);
        const shown = flipped.has(p.id);
        const tier = a ? tierOfPoints(a.points) : null;
        const times = a?.animal != null ? (shared.get(a.animal) ?? 1) : 1;
        const gained = a?.points ?? 0;
        const score = shown ? p.score : p.score - gained;
        // The card just flipped: its points fly down into the score under it.
        const flying = shown && gained > 0 && tier != null && latest.includes(p.id);
        return (
          <Seat
            key={p.id}
            player={p}
            you={you}
            named={big || room.players.length > 1}
            score={flying ? <FlyScore from={p.score - gained} to={p.score} tier={tier} fast={room.revealFast} /> : score}
          >
            <div className={`${r.flip} ${shown ? r.flipped : ""} ${shown && tier === 4 ? r.glow : ""}`}>
              {!shown ? (
                <PlayingCard state="faceDown" foot="" />
              ) : a && tier != null && a.name ? (
                <PlayingCard tier={tier} name={a.name} suit={a.suit} foot={`${TIERS[tier].name}${times > 1 ? ` · ×${times}` : ""}`} />
              ) : (
                <PlayingCard state="empty" name="No answer" foot="" corner="" />
              )}
            </div>
          </Seat>
        );
      })}
    </div>
  );
}

/** Whether the device asks for less motion: the points then land at once. */
const stillMotion = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * A score whose card just flipped: a chip with the card's points (its tier's color; big and gold for a wildcard) drops
 * from the card into the score, which then turns to the new total with a bump.
 */
function FlyScore({ from, to, tier, fast }: { from: number; to: number; tier: number; fast: boolean }) {
  const box = useRef<HTMLSpanElement>(null);
  const [y, setY] = useState<number | null>(null);
  const [landed, setLanded] = useState(stillMotion);
  const wild = tier === 4;
  // From the card's points (near its top) to here, in the seat's own pixels (the seat is the offset parent of both,
  // and the TV's zoom doesn't change these).
  useLayoutEffect(() => {
    const score = box.current;
    const card = score?.closest(`.${r.seat}`)?.firstElementChild as HTMLElement | null | undefined;
    setY(score && card ? card.offsetTop + card.offsetHeight * 0.22 - (score.offsetTop + score.offsetHeight / 2) : 0);
  }, []);
  return (
    <span ref={box} className={`${r.flyScore} ${landed ? (wild ? r.landedWild : r.landed) : ""}`}>
      {landed ? to : from}
      {!landed && y != null && (
        <span
          className={`${r.chip} ${wild ? r.chipWild : ""}`}
          style={{ "--y": `${y}px`, "--speed": fast ? FAST : 1, "--chip": `var(--t${tier})` } as CSSProperties}
          onAnimationEnd={() => setLanded(true)}
          aria-hidden="true"
        >
          +{to - from}
        </span>
      )}
      {landed && wild && <span className={r.ring} aria-hidden="true" />}
    </span>
  );
}

/** A number counting up from `from` to `to`, starting after `delay` milliseconds. */
function Count({ from, to, delay }: { from: number; to: number; delay: number }) {
  const [n, setN] = useState(from);
  useEffect(() => {
    let raf = 0;
    const t = setTimeout(() => {
      const t0 = performance.now();
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / COUNT_MS);
        setN(Math.round(from + (to - from) * (1 - (1 - k) ** 3)));
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, delay);
    return () => {
      clearTimeout(t);
      cancelAnimationFrame(raf);
    };
  }, [from, to, delay]);
  return <>{n}</>;
}

// ── Standings ─────────────────────────────────────────────────────────────

/** The standings race: rows start in the order before the round, the points count in, then they slide into place. */
const RACE_AT = 400;
const COUNT_MS = 600;
const RACE_STAGGER = 150;

/**
 * Everyone ranked, with how their place moved this round and the points it gave them. `answers`: each player's answer
 * too (the TV, which has room).
 */
export function Standings({
  room,
  you,
  title,
  answers = false,
  final = false,
}: {
  room: RoomView;
  you: string;
  title: string;
  answers?: boolean;
  final?: boolean;
}) {
  const moves = places(room);
  const answerOf = new Map(room.answers.map((a) => [a.playerId, a]));
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  const gainOf = (id: string) => answerOf.get(id)?.points ?? 0;
  const before = [...room.players].sort((a, b) => b.score - gainOf(b.id) - (a.score - gainOf(a.id)));
  // The race (not on the final points): 0 the order before the round, 1 the points counting in, 2 the new order.
  // Worked out once, when the standings first show.
  const [race] = useState(() => !final && !stillMotion());
  const [seats] = useState(room.players.length);
  const [phase, setPhase] = useState(race ? 0 : 2);
  useEffect(() => {
    if (!race) return;
    const t1 = setTimeout(() => setPhase(1), RACE_AT);
    const t2 = setTimeout(() => setPhase(2), RACE_AT + COUNT_MS + RACE_STAGGER * seats + 150);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [race, seats]);
  // Where each place's row sits, so a row can be drawn at its place before the round.
  const rows = useRef<(HTMLLIElement | null)[]>([]);
  const [slots, setSlots] = useState<number[] | null>(null);
  useLayoutEffect(() => {
    if (race) setSlots(rows.current.map((el) => el?.offsetTop ?? 0));
  }, [race]);
  return (
    <section className={`${ui.panel} ${r.standingsPanel}`}>
      <span className={styles.kicker}>{title}</span>
      <ol className={`${r.standings} ${answers ? r.withAnswers : ""}`}>
        {ranked.map((p, i) => {
          const m = moves.get(p.id)!;
          const k = before.indexOf(p);
          const racing = phase < 2;
          const shift = racing && slots ? slots[k] - slots[i] : 0;
          const from = p.score - m.gained;
          // (After the first round there was no order before it to move from.)
          const moved = room.index ? m.before - m.after : 0;
          const a = answerOf.get(p.id);
          const tier = a ? tierOfPoints(a.points) : null;
          return (
            <li
              key={p.id}
              ref={(el) => {
                rows.current[i] = el;
              }}
              className={`${(racing ? m.before === 1 && from > 0 : m.after === 1 && p.score > 0) ? r.top : ""} ${p.id === you ? r.mine : ""} ${!final && phase === 2 && slots ? r.raced : ""} ${m.after < m.before ? r.climb : ""}`}
              style={shift ? { transform: `translateY(${shift}px)` } : undefined}
            >
              <span className={r.place}>{racing ? m.before : m.after}</span>
              <span className={r.who}>
                <Dot player={p} />
                <span className={r.whoName}>{p.id === you ? "You" : p.name}</span>
              </span>
              {answers && (
                <span className={r.answer}>
                  {a?.name && tier != null ? (
                    <>
                      <b className={styles[`t${tier}`]}>{a.name}</b>
                      <small>{TIERS[tier].name}</small>
                    </>
                  ) : (
                    <span className={r.none}>No answer</span>
                  )}
                </span>
              )}
              {!final && (
                <>
                  <span className={`${r.move} ${moved > 0 ? r.up : moved < 0 ? r.down : ""} ${racing ? r.hidden : r.shown}`}>
                    {moved > 0 ? `▲${moved}` : moved < 0 ? `▼${-moved}` : "–"}
                  </span>
                  <span className={`${r.gained} ${phase === 0 ? r.hidden : ""}`}>+{m.gained}</span>
                </>
              )}
              <span className={r.total}>
                {phase === 0 ? from : phase === 1 ? <Count from={from} to={p.score} delay={RACE_STAGGER * k} /> : p.score}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

// ── The end ───────────────────────────────────────────────────────────────

/** "You 🏆", "Ann 🏆", or every name in a tie. */
export function winnerLine(room: RoomView, you: string): string {
  const top = Math.max(0, ...room.players.map((p) => p.score));
  const winners = room.players.filter((p) => p.score === top);
  if (!top || !winners.length) return "Nobody 🏆";
  return `${winners.map((p) => (p.id === you ? "You" : p.name)).join(" & ")} 🏆`;
}

/** The game's best answers, as cards, with who and in which category. */
export function BestAnswers({ room, you }: { room: RoomView; you: string }) {
  if (!room.best.length) return null;
  return (
    <section className={ui.panel}>
      <span className={styles.kicker}>Best answers</span>
      <div className={r.best}>
        {room.best.map((a, i) => {
          const tier = tierOfPoints(a.points) ?? 0;
          const p = room.players.find((x) => x.id === a.playerId);
          return (
            <div key={i} className={r.bestOne}>
              <PlayingCard tier={tier} name={a.name} suit={a.suit} />
              <span className={r.seatName}>
                <Dot player={p} />
                <span>{a.playerId === you ? "You" : (p?.name ?? "Someone")}</span>
              </span>
              <span className={r.bestCat}>{getCategory(a.category)?.title}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Over({ room, you, isHost, send }: { room: RoomView; you: string; isHost: boolean; send: Send }) {
  const host = room.players.find((p) => p.isHost);
  return (
    <>
      <section className={`${ui.panel} ${r.winner}`}>
        <span className={styles.kicker}>Winner</span>
        <h2>{winnerLine(room, you)}</h2>
      </section>
      <Standings room={room} you={you} title="Final points" final />
      <BestAnswers room={room} you={you} />
      {isHost ? (
        <div className={r.endButtons}>
          <button className={`${ui.btn} ${ui.primary}`} type="button" onClick={() => send({ type: "playAgain" })}>
            Play again
          </button>
          <button className={`${ui.btn} ${r.ghost}`} type="button" onClick={() => send({ type: "lobby" })}>
            Change settings
          </button>
        </div>
      ) : (
        <p className={r.waiting}>Waiting for {host?.name ?? "the host"} to start the next game…</p>
      )}
      {room.gameId && (
        <Link className={r.results} to={`/wildcard/results/${room.gameId}`} state={{ room: room.code }}>
          Every round and answer →
        </Link>
      )}
    </>
  );
}
