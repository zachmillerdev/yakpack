import { useCallback, useEffect, useRef, useState } from "react";
import { PLAYER_COLORS, findersOf, type ClaimResult, type JoinError, type PublicPlayer, type RoomView, type Settings } from "../protocol";
import { HIDDEN_POINTS, MAX_PLAYERS, MIN_WORD, MODES, ROUND_SECONDS, SIZES, TIME_UP_MS } from "../settings";
import { getTheme } from "../themes";
import { useRoom } from "../lib/useRoom";
import { serverNow } from "../../../lib/rooms/clock";
import { statsChanged } from "../lib/api";
import { play } from "../../../lib/sound";
import Reconnecting from "../../ballpark/components/Reconnecting";
import SoundToggle from "../../ballpark/components/SoundToggle";
import { forgetLeftRoom, rememberLeftRoom } from "../../../lib/rooms/tickets";
import { useScrollToTopOn } from "../../../lib/rooms/useScrollToTopOn";
import type { Verdict } from "./Grid";
import Play, { leaveRound } from "./Play";
import Reveal, { FAST, RevealButtons, revealMs } from "./Reveal";
import { TvCard, TvIcon } from "../../../lib/rooms/tv/TvCard";
import Grid from "./Grid";
import { findPath } from "../solver";
import Words, { useToast, type Toast } from "./Words";
import { hiddenFinders, shareLine } from "../lib/finders";
import WordLists from "./WordLists";
import ui from "../../ballpark/components/ui.module.css";
import { GameSwitch, MovedNote, useFollowMove } from "../../../lib/rooms/GameSwitch";
import YourName from "../../../lib/rooms/YourName";
import styles from "../Dibs.module.css";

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
  /** Arrived from a room that switched to Dibs: who switched (see GameSwitch.tsx). */
  movedBy?: string;
}

/** A room with friends: the lobby, a round (everyone racing to call dibs on words), then the standings. */
export default function Room({ code, name, onExit, movedBy }: Props) {
  const [toast, showToast] = useToast();
  const latest = useRef<RoomView | null>(null);
  const onClaimed = useCallback(
    (claim: ClaimResult) => {
      if (claim.result === "taken") {
        play("alreadyFound");
        const by = latest.current?.players.find((p) => p.id === claim.by)?.name ?? "Someone";
        showToast(`Too slow! ${by} called dibs on {word}`, claim.word);
      }
    },
    [showToast],
  );
  const { room, you, status, error, send, leave, playHere, moved } = useRoom(code, name, onClaimed);
  // As the name you have now (you may have changed it in the lobby, or been given one).
  useFollowMove(moved, room?.players.find((p) => p.id === you)?.name ?? name);
  // "Ann switched to Dibs", until the first game starts.
  const [showMoved, setShowMoved] = useState(!!movedBy);
  if (showMoved && room && room.phase !== "lobby") setShowMoved(false);
  useEffect(() => {
    latest.current = room;
  }, [room]);
  useScrollToTopOn(room ? room.phase : null);
  // The end-of-round reveal plays once per round (a reload goes straight to the standings).
  const revealKey = room?.phase === "over" && room.grid ? `${room.code}:${room.grid.letters}:${room.claims.length}` : null;
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  // "All words" for this round, shown in the room (the words aren't kept anywhere else).
  const [wordsKey, setWordsKey] = useState<string | null>(null);
  const showWords = (open: boolean) => {
    setWordsKey(open ? revealKey : null);
    window.scrollTo(0, 0);
  };
  const markRevealed = useCallback(() => {
    if (!revealKey) return;
    rememberRevealed(revealKey);
    setRevealedKey(revealKey);
  }, [revealKey]);
  // Played already in this tab, the host skipped it (for everyone), or a TV has finished playing it (phones waiting for
  // it move on together, in step with it).
  const revealed =
    revealKey != null && (revealedKey === revealKey || wasRevealed(revealKey) || !!room?.revealSkipped || !!room?.revealDone);
  const showingReveal = !!room && room.phase === "over" && revealKey != null && !revealed && room.claims.length > 0;
  // A reveal that plays to the end finishes with the winner's sound. A skipped one ends early, so it plays here.
  const skipped = !!room?.revealSkipped;
  const wasShowingReveal = useRef(false);
  // (With a TV, the TV plays it.)
  const tv = !!room?.screens;
  useEffect(() => {
    if (wasShowingReveal.current && !showingReveal && skipped && !tv) play("winner");
    wasShowingReveal.current = showingReveal;
  }, [showingReveal, skipped, tv]);
  // When the clock runs out, the round stays on screen a moment with "Time's up!" over it (see Play), then what's next
  // fades in. The room has moved on by then (and dropped the deadline), so the round's last view is kept for it.
  // (Worked out while rendering, not in an effect, so the round stays on screen without a blink in between.)
  const [lastRound, setLastRound] = useState<RoomView | null>(null);
  const [ending, setEnding] = useState<RoomView | null>(null);
  if (room?.phase === "playing" && lastRound !== room) setLastRound(room);
  if (room && room.phase !== "playing" && lastRound) {
    setLastRound(null);
    // (A round that ended early, its clock cut short: time's up from now.)
    const end = lastRound.deadline && Math.min(lastRound.deadline, serverNow());
    if (room.phase === "over" && end && serverNow() < end + TIME_UP_MS) setEnding({ ...lastRound, deadline: end });
  }
  useEffect(() => {
    if (!ending?.deadline) return;
    const id = setTimeout(() => setEnding(null), Math.max(0, ending.deadline + TIME_UP_MS - serverNow()));
    return () => clearTimeout(id);
  }, [ending]);
  // A round's over: your games and places have changed, so the home page asks for them afresh.
  const over = room?.phase === "over";
  useEffect(() => {
    if (over) statsChanged();
  }, [over]);
  const inRoom = !!room;
  useEffect(() => {
    if (inRoom) forgetLeftRoom("dibs:left");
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
    if (room.phase === "playing") rememberLeftRoom("dibs:left", room.code);
    leave();
    leaveRound(onExit);
  };

  const round = room.phase === "playing" ? room : room.phase === "over" ? ending : null;
  // The host's Normal / Fast and Skip, for the reveal, here or on the TV.
  const revealControls = isHost
    ? {
        onSkip: () => send({ type: "skipReveal" }),
        onSpeed: (fast: boolean) => send({ type: "revealSpeed", fast }),
      }
    : {};
  return (
    <div className={`${styles.roomColumn} ${round ? styles.playScreen : ""}`}>
      {status === "reconnecting" && <Reconnecting onLeave={exit} />}
      {status === "replaced" && <Reconnecting onLeave={exit} onPlayHere={playHere} />}
      {room.phase === "lobby" && showMoved && movedBy && movedBy !== room.players.find((p) => p.id === you)?.name && (
        <MovedNote by={movedBy} game="dibs" />
      )}
      {room.phase === "lobby" && <Lobby room={room} you={you} isHost={isHost} send={send} />}
      {round && <Round room={round} you={you} send={send} toast={toast} showToast={showToast} />}
      {room.phase === "over" &&
        !round &&
        (showingReveal && tv ? (
          <RevealOnTv key={revealKey} room={room} onDone={markRevealed} {...revealControls} />
        ) : showingReveal ? (
          <Reveal key={revealKey} room={room} onDone={markRevealed} {...revealControls} />
        ) : wordsKey != null && wordsKey === revealKey ? (
          <AllWords room={room} onBack={() => showWords(false)} />
        ) : (
          <Over room={room} you={you} isHost={isHost} send={send} onAllWords={() => showWords(true)} />
        ))}
      <div className={styles.roomFooter}>
        <span>
          Room <span className={styles.code}>{room.code}</span>
        </span>
        <SoundToggle />
        <button className={`${ui.btn} ${styles.leave}`} type="button" onClick={exit}>
          Leave room
        </button>
      </div>
    </div>
  );
}

/** Rounds whose reveal has played in this tab, so a reload goes straight to the standings. */
const REVEALED_KEY = "dibs:revealed";
function wasRevealed(key: string): boolean {
  try {
    return (JSON.parse(sessionStorage.getItem(REVEALED_KEY) ?? "[]") as string[]).includes(key);
  } catch {
    return false;
  }
}
function rememberRevealed(key: string): void {
  try {
    const seen = (JSON.parse(sessionStorage.getItem(REVEALED_KEY) ?? "[]") as string[]).slice(-9);
    sessionStorage.setItem(REVEALED_KEY, JSON.stringify([...seen, key]));
  } catch {
    // Blocked storage: a reload just plays the reveal again.
  }
}

const dot = (p: PublicPlayer | undefined) => (
  <span className={styles.dot} style={{ background: p ? PLAYER_COLORS[p.color % PLAYER_COLORS.length] : undefined }} aria-hidden="true" />
);

// ── Lobby ─────────────────────────────────────────────────────────────────

function Lobby({ room, you, isHost, send }: { room: RoomView; you: string; isHost: boolean; send: Send }) {
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}/dibs?room=${room.code}`;
  const host = room.players.find((p) => p.isHost);
  const set = (s: Partial<Settings>) => send({ type: "settings", settings: { ...room.settings, ...s } });
  const start = () => send({ type: "start" });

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
        current="dibs"
        isHost={isHost}
        tv={room.screens > 0}
        titleClass={styles.panelLabel}
        name={
          <span className={styles.logoName}>
            Dib<span className={styles.logoAccent}>s</span>
          </span>
        }
        onSwitch={(game) => send({ type: "switchGame", game })}
      />
      <section className={ui.panel}>
        <span className={ui.label}>Room code</span>
        <p className={styles.bigCode}>{room.code}</p>
        <p className={`${ui.muted} ${styles.flush}`}>
          Friends can join with this code on Yak Pack's home page, or with this link: <span className={styles.linkText}>{link}</span>{" "}
          <button className={`${ui.btn} ${styles.small}`} type="button" onClick={copy}>
            {copied ? "Copied" : "Copy link"}
          </button>
        </p>
        <TvCard screens={room.screens} isHost={isHost} onDrop={() => send({ type: "dropScreens" })} />
      </section>

      <section className={ui.panel}>
        <h3 className={styles.panelLabel}>
          Players ({room.players.length}/{MAX_PLAYERS})
        </h3>
        <ul className={styles.players}>
          {room.players.map((p) => (
            <li key={p.id} className={`${styles.player} ${p.id === you ? styles.you : ""} ${p.connected ? "" : styles.away}`}>
              {dot(p)}
              {p.id === you ? (
                <YourName
                  name={p.name}
                  nameClass={styles.playerName}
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
                <span className={styles.playerName}>
                  {p.name}
                  {p.isHost && <span className={styles.tag}>Host</span>}
                  {!p.connected && <span className={styles.tag}>Away</span>}
                </span>
              )}
              {isHost && p.id !== you && (
                <button
                  className={`${ui.btn} ${ui.danger} ${styles.small}`}
                  type="button"
                  onClick={() => send({ type: "kick", playerId: p.id })}
                >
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
            <span className={ui.label}>Mode</span>
            <div className={ui.seg} role="group" aria-label="Mode">
              {MODES.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  disabled={!isHost}
                  aria-pressed={room.settings.mode === mode}
                  onClick={() => set({ mode })}
                >
                  {mode === "dibs" ? "Dibs" : "Share"}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className={ui.label}>Grid</span>
            <div className={ui.seg} role="group" aria-label="Grid size">
              {SIZES.map((size) => (
                <button
                  key={size}
                  type="button"
                  disabled={!isHost}
                  aria-pressed={room.settings.size === size}
                  onClick={() => set({ size })}
                >
                  {size}×{size}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className={ui.label}>Time</span>
            <div className={ui.seg} role="group" aria-label="Time">
              {ROUND_SECONDS.map((seconds) => (
                <button
                  key={seconds}
                  type="button"
                  disabled={!isHost}
                  aria-pressed={room.settings.seconds === seconds}
                  onClick={() => set({ seconds })}
                >
                  {seconds / 60} min
                </button>
              ))}
            </div>
          </div>
        </div>
        <p className={styles.note}>
          {room.settings.mode === "share"
            ? "Everyone scores the words they find. Words only you find score double."
            : "The first to find a word gets it."}{" "}
          Each game gets a surprise theme. Theme words score double.
        </p>
        <div className={styles.startRow}>
          {isHost ? (
            <>
              <button className={`${ui.btn} ${ui.primary} ${ui.desktopAction}`} type="button" onClick={start}>
                Start game
              </button>
              {room.players.length < 2 && <span className={ui.muted}>Start solo or wait for friends.</span>}
            </>
          ) : (
            <span className={ui.muted}>Waiting for {host?.name ?? "the host"} to start the game…</span>
          )}
        </div>
      </section>
      {isHost && (
        <div className={ui.actionBar}>
          <button className={`${ui.btn} ${ui.primary}`} type="button" onClick={start}>
            Start game
          </button>
        </div>
      )}
    </>
  );
}

// ── Playing ───────────────────────────────────────────────────────────────

function Round({
  room,
  you,
  send,
  toast,
  showToast,
}: {
  room: RoomView;
  you: string;
  send: Send;
  toast: Toast | null;
  showToast: (text: string, word?: string, tone?: "theme") => void;
}) {
  const grid = room.grid!;
  const byId = new Map(room.players.map((p) => [p.id, p]));
  const onWord = (word: string): Verdict => {
    if (word.length < MIN_WORD) {
      showToast(`Words need ${MIN_WORD}+ letters`);
      return "bad";
    }
    if (!grid.words.includes(word)) {
      showToast("{word} isn't in our word list", word);
      return "bad";
    }
    const claim = room.claims.find((c) => c.word === word);
    const share = room.settings.mode === "share";
    if (claim && (findersOf(claim).includes(you) || !share)) {
      showToast(
        findersOf(claim).includes(you)
          ? "{word} is already yours"
          : `Too slow! ${byId.get(claim.by)?.name ?? "Someone"} called dibs on {word}`,
        word,
      );
      return "old";
    }
    send({ type: "claim", word });
    const hidden = word === grid.hidden;
    const theme = grid.themeWords.includes(word);
    // No points until the reveal at the end: nobody knows the score while playing (or, in Share, who else found it).
    const got = share ? "Got it!" : "Dibs!";
    showToast(
      hidden ? "⭐ {word} The best word!" : theme ? `{word} ${got} A theme word` : `{word} ${got}`,
      word,
      hidden || theme ? "theme" : undefined,
    );
    return "good";
  };

  const themeCount = room.claims.filter((c) => c.theme && findersOf(c).includes(you)).length;
  return (
    <Play
      grid={grid}
      startsAt={room.startsAt ?? 0}
      deadline={room.deadline ?? serverNow()}
      toast={toast}
      themeCount={themeCount}
      onWord={onWord}
      quiet={room.screens > 0}
    />
  );
}

/**
 * With a TV, the reveal plays there: phones wait until the TV says it's done (the room passes it on: revealDone), then
 * show the standings, all at once. A TV's browser runs behind, so phones don't go by the clock, unless the TV never
 * says (it's gone, say): then they move on a little after it should have finished. The host can still change its speed
 * or skip it, for everyone.
 */
/** How long phones wait past the reveal's expected end for the TV to say it's done, before moving on without it. */
const TV_LATE_MS = 5_000;

function RevealOnTv({
  room,
  onDone,
  onSkip,
  onSpeed,
}: {
  room: RoomView;
  onDone: () => void;
  onSkip?: () => void;
  onSpeed?: (fast: boolean) => void;
}) {
  // When the reveal ends: it starts at the room's speed, and changed part way, what's left of it takes half (or twice)
  // as long, as on the TV.
  const [end, setEnd] = useState(() => Date.now() + revealMs(room.claims) / (room.revealFast ? FAST : 1));
  const fast = room.revealFast;
  const [wasFast, setWasFast] = useState(fast);
  if (fast !== wasFast) {
    setWasFast(fast);
    setEnd((e) => {
      const left = Math.max(0, e - Date.now());
      return Date.now() + (fast ? left / FAST : left * FAST);
    });
  }
  useEffect(() => {
    const id = setTimeout(onDone, Math.max(0, end + TV_LATE_MS - Date.now()));
    return () => clearTimeout(id);
  }, [end, onDone]);
  return (
    <section className={`${ui.panel} ${styles.onTv}`} role="status">
      <TvIcon />
      <p>Time's up! Watch the TV for who got what.</p>
      <RevealButtons fast={room.revealFast} onSpeed={onSpeed} onSkip={onSkip} />
    </section>
  );
}

// ── Game over ─────────────────────────────────────────────────────────────

const MEDALS = ["🥇", "🥈", "🥉"];

/**
 * The end of a round: a winner card (the theme, who won, the standings and what's next), then the grid with the hidden
 * word traced, and the best words nobody called dibs on.
 */
function Over({
  room,
  you,
  isHost,
  send,
  onAllWords,
}: {
  room: RoomView;
  you: string;
  isHost: boolean;
  send: Send;
  onAllWords: () => void;
}) {
  const grid = room.grid;
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  const top = ranked[0];
  const tie = ranked.length > 1 && ranked[1].score === top?.score;
  const host = room.players.find((p) => p.isHost);
  const finders = hiddenFinders(room, you);
  const theme = grid ? getTheme(grid.theme) : undefined;
  const share = room.settings.mode === "share";
  let place = 0;
  return (
    <div className={styles.column}>
      <section className={`${ui.panel} ${styles.winnerCard}`}>
        {grid && (
          <span className={styles.themeBadge}>
            <span aria-hidden="true">{theme?.emoji}</span> {theme?.title ?? grid.theme}
          </span>
        )}
        <h2 className={styles.overTitle}>
          {!top || top.score === 0 ? (
            "Time!"
          ) : tie ? (
            <span className={styles.nowrap}>It's a tie! 🎉</span>
          ) : (
            <>
              {top.id === you ? "You" : top.name} <span className={styles.nowrap}>{top.id === you ? "win" : "wins"}! 🎉</span>
            </>
          )}
        </h2>
        <ol className={`${styles.standings} ${styles.winnerList}`}>
          {ranked.map((p, i) => {
            if (i === 0 || p.score !== ranked[i - 1].score) place = i;
            return (
              <li key={p.id} className={place === 0 && p.score > 0 ? styles.first : ""}>
                <span aria-hidden="true">{MEDALS[place] ?? dot(p)}</span>
                <span>
                  {p.name}
                  {p.id === you && " (you)"}
                  {share && <small className={styles.standSub}>{shareLine(room, p.id)}</small>}
                </span>
                <span className={styles.pts}>{p.score}</span>
              </li>
            );
          })}
        </ol>
        {isHost ? (
          <div className={styles.winnerActions}>
            <button className={`${ui.btn} ${ui.primary}`} type="button" onClick={() => send({ type: "playAgain" })}>
              Play again
            </button>
            <button className={ui.btn} type="button" onClick={() => send({ type: "lobby" })}>
              Change settings
            </button>
          </div>
        ) : (
          <p className={styles.waiting}>Waiting for {host?.name ?? "the host"} to start the next game…</p>
        )}
      </section>
      <div className={`${styles.overGrid} ${styles.even}`}>
        {grid && (
          <section className={ui.panel}>
            <Grid
              letters={grid.letters}
              size={grid.size}
              still
              trace={{ word: grid.hidden, path: findPath(grid.letters, grid.hidden) ?? [] }}
              className={styles.mini}
            />
            <p className={styles.hiddenCaption}>
              ⭐ {finders ? `${finders} found the best word:` : "Nobody found the best word:"} <b>{grid.hidden}</b>
              {finders && ` · +${HIDDEN_POINTS}`}
            </p>
          </section>
        )}
        <section className={ui.panel}>
          {room.missed.length > 0 && (
            <>
              <span className={styles.kicker}>{share ? "Nobody found" : "Nobody called dibs on"}</span>
              <div className={styles.missedChips}>
                <Words words={room.missed} />
              </div>
            </>
          )}
          <button className={`${styles.textLink} ${styles.linkButton}`} type="button" onClick={onAllWords}>
            All words →
          </button>
        </section>
      </div>
    </div>
  );
}

/**
 * "All words" for the round just played, in the room: every word called, in its finder's colour, and the best ones
 * nobody called. It's only here until the next round (nothing about the words is saved).
 */
function AllWords({ room, onBack }: { room: RoomView; onBack: () => void }) {
  const grid = room.grid!;
  const theme = getTheme(grid.theme);
  const byId = new Map(room.players.map((p) => [p.id, p]));
  // (A word several players found, in Share, has no one colour: no dot.)
  const found = room.claims.map((c) => ({
    word: c.word,
    points: c.points,
    theme: c.theme,
    hidden: c.hidden,
    color: c.also?.length ? undefined : byId.get(c.by)?.color,
  }));
  const legend = [
    ...new Map(
      room.claims.flatMap((c) => {
        const p = c.also?.length ? undefined : byId.get(c.by);
        return p ? [[p.name, p.color] as [string, number]] : [];
      }),
    ).entries(),
  ];
  return (
    <div className={styles.column}>
      <button className={`${styles.back} ${styles.linkButton}`} type="button" onClick={onBack}>
        ← Results
      </button>
      <span className={`${styles.themeBadge} ${styles.resultsTheme}`}>
        <span aria-hidden="true">{theme?.emoji}</span> {theme?.title ?? grid.theme}
      </span>
      <div className={`${styles.column} ${styles.allWords}`}>
        <WordLists
          found={found}
          hidden={grid.hidden}
          hiddenFound={!!room.hiddenBy}
          missed={room.missed}
          missedLabel={room.settings.mode === "share" ? "Nobody found" : "Nobody called dibs on"}
          legend={legend}
        />
      </div>
    </div>
  );
}
