import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { PLAYER_COLORS, type ClaimResult, type JoinError, type PublicPlayer, type RoomView, type Settings } from "../protocol";
import { HIDDEN_BONUS, MAX_PLAYERS, MIN_WORD, ROUND_SECONDS, SIZES, pointsFor } from "../settings";
import { getTheme } from "../themes";
import { useRoom } from "../lib/useRoom";
import Reconnecting from "../../ballpark/components/Reconnecting";
import { forgetLeftRoom, rememberLeftRoom } from "../../../lib/rooms/tickets";
import { useScrollToTopOn } from "../../../lib/rooms/useScrollToTopOn";
import type { Verdict } from "./Grid";
import Play from "./Play";
import Words, { useToast } from "./Words";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Dibs.module.css";

const JOIN_ERROR_MESSAGES: Record<JoinError, string> = {
  no_room: "There's no room with that code. Check the code and try again.",
  name_taken: "Someone in that room already has that name. Pick a different one.",
  room_full: `That room is full (${MAX_PLAYERS} players).`,
  game_in_progress: "That room's game has already started.",
  bad_name: "Enter a name first.",
  kicked: "The host removed you from the room.",
};

type Send = ReturnType<typeof useRoom>["send"];

interface Props {
  code: string;
  name: string;
  /** Back to the home screen, with a message if joining failed. `retry`: the room's fine, only the name wasn't. */
  onExit: (message?: string, retry?: boolean) => void;
}

/** A vs friends room: the lobby, a round (everyone racing to call dibs on words), then the standings. */
export default function Room({ code, name, onExit }: Props) {
  const [toast, showToast] = useToast();
  const latest = useRef<RoomView | null>(null);
  const onClaimed = useCallback(
    (claim: ClaimResult) => {
      if (claim.result === "taken") {
        const by = latest.current?.players.find((p) => p.id === claim.by)?.name ?? "Someone";
        showToast(`Too slow! ${by} called dibs on ${claim.word.toUpperCase()}`);
      }
    },
    [showToast],
  );
  const { room, you, status, error, send, leave } = useRoom(code, name, onClaimed);
  useEffect(() => {
    latest.current = room;
  }, [room]);
  useScrollToTopOn(room ? room.phase : null);
  const inRoom = !!room;
  useEffect(() => {
    if (inRoom) forgetLeftRoom("dibs:left");
  }, [inRoom]);
  useEffect(() => {
    if (error) onExit(JOIN_ERROR_MESSAGES[error], error === "name_taken" || error === "bad_name");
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
    onExit();
  };

  return (
    <>
      {status === "reconnecting" && <Reconnecting onLeave={exit} />}
      {room.phase === "lobby" && <Lobby room={room} you={you} isHost={isHost} send={send} />}
      {room.phase === "playing" && <Round room={room} you={you} send={send} toast={toast} showToast={showToast} />}
      {room.phase === "over" && <Over room={room} you={you} isHost={isHost} send={send} />}
      <div className={styles.roomFooter}>
        <span>
          Room <span className={styles.code}>{room.code}</span>
        </span>
        <button className={`${ui.btn} ${styles.small}`} type="button" onClick={exit}>
          Leave room
        </button>
      </div>
    </>
  );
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

  const invite = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ text: `Play Dibs with me: ${link}` });
        return;
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className={styles.column}>
      <div className={styles.roomHead}>
        <div>
          <span className={styles.kicker}>Room {room.code}</span>
          <h2 className={styles.roomTitle}>Waiting for friends</h2>
        </div>
        <button className={styles.linkBtn} type="button" onClick={invite}>
          {copied ? "Link copied" : "Invite ↗"}
        </button>
      </div>

      <section className={ui.panel}>
        <div className={styles.setting}>
          <span className={styles.kicker}>Grid</span>
          <div className={styles.segs} role="group" aria-label="Grid size">
            {SIZES.map((size) => (
              <button key={size} type="button" disabled={!isHost} aria-pressed={room.settings.size === size} onClick={() => set({ size })}>
                {size}×{size}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.setting}>
          <span className={styles.kicker}>Time</span>
          <div className={styles.segs} role="group" aria-label="Time">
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
        <p className={styles.note}>Each game gets a surprise theme. Theme words score double.</p>
      </section>

      <section className={ui.panel}>
        <span className={styles.kicker}>
          Players · {room.players.length}/{MAX_PLAYERS}
        </span>
        <ul className={styles.players}>
          {room.players.map((p) => (
            <li key={p.id} className={p.connected ? "" : styles.away}>
              {dot(p)}
              <span>
                {p.name}
                {p.id === you && " (you)"}
                {p.isHost && " · host"}
              </span>
              {isHost && p.id !== you && (
                <button
                  className={styles.kick}
                  type="button"
                  aria-label={`Remove ${p.name}`}
                  onClick={() => send({ type: "kick", playerId: p.id })}
                >
                  ×
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      {isHost ? (
        <button className={`${ui.btn} ${ui.primary}`} type="button" onClick={() => send({ type: "start" })}>
          Start game
        </button>
      ) : (
        <p className={styles.waiting}>Waiting for {host?.name ?? "the host"} to start…</p>
      )}
    </div>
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
  toast: string | null;
  showToast: (message: string) => void;
}) {
  const grid = room.grid!;
  const byId = new Map(room.players.map((p) => [p.id, p]));
  const onWord = (word: string): Verdict => {
    if (word.length < MIN_WORD) {
      showToast(`Words need ${MIN_WORD}+ letters`);
      return "bad";
    }
    if (!grid.words.includes(word)) {
      showToast(`${word.toUpperCase()} isn't in our word list`);
      return "bad";
    }
    const claim = room.claims.find((c) => c.word === word);
    if (claim) {
      showToast(
        claim.by === you ? "Already yours" : `Too slow! ${byId.get(claim.by)?.name ?? "Someone"} called dibs on ${word.toUpperCase()}`,
      );
      return "old";
    }
    send({ type: "claim", word });
    const hidden = word === grid.hidden;
    const theme = grid.themeWords.includes(word);
    const pts = pointsFor(word, { theme, hidden });
    showToast(hidden ? `⭐ The hidden word! +${pts}` : theme ? `Theme word! +${pts}` : `Dibs! +${pts}`);
    return "good";
  };

  const others = room.claims.filter((c) => c.by !== you).slice(0, 2);
  return (
    <Play
      grid={grid}
      kicker={`Room ${room.code}`}
      deadline={room.deadline ?? Date.now()}
      scores={
        <div className={styles.scores}>
          {[...room.players]
            .sort((a, b) => (a.id === you ? -1 : b.id === you ? 1 : 0))
            .map((p) => (
              <span key={p.id} className={styles.score} style={{ color: PLAYER_COLORS[p.color % PLAYER_COLORS.length] }}>
                {p.id === you ? "You" : p.name} {p.score}
              </span>
            ))}
        </div>
      }
      feed={
        <p className={styles.feed} aria-live="polite">
          {others.map((c, i) => (
            <span key={c.word}>
              {i > 0 && " · "}
              <b>{byId.get(c.by)?.name}</b> called dibs on <b>{c.word.toUpperCase()}</b>
            </span>
          ))}
        </p>
      }
      words={room.claims.map((c) => ({ ...c, color: byId.get(c.by)?.color }))}
      toast={toast}
      onWord={onWord}
    />
  );
}

// ── Game over ─────────────────────────────────────────────────────────────

const MEDALS = ["🥇", "🥈", "🥉"];

function Over({ room, you, isHost, send }: { room: RoomView; you: string; isHost: boolean; send: Send }) {
  const grid = room.grid;
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  const top = ranked[0];
  const tie = ranked.length > 1 && ranked[1].score === top?.score;
  const host = room.players.find((p) => p.isHost);
  const finder = room.players.find((p) => p.id === room.hiddenBy);
  const theme = grid ? getTheme(grid.theme) : undefined;
  let place = 0;
  return (
    <div className={styles.column}>
      <div>
        <span className={styles.kicker}>
          Room {room.code} · {theme?.title ?? grid?.theme} · {room.settings.size}×{room.settings.size}
        </span>
        <h2 className={styles.overTitle}>
          {!top || top.score === 0 ? "Time!" : tie ? "It's a tie!" : top.id === you ? "You win! 🎉" : `${top.name} wins! 🎉`}
        </h2>
      </div>
      <div className={styles.overGrid}>
        <div className={styles.column}>
          <section className={ui.panel}>
            <ol className={styles.standings}>
              {ranked.map((p, i) => {
                if (i === 0 || p.score !== ranked[i - 1].score) place = i;
                return (
                  <li key={p.id}>
                    <span aria-hidden="true">{MEDALS[place] ?? dot(p)}</span>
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
          {grid && (
            <div className={styles.star}>
              ⭐ {finder ? <>{finder.id === you ? "You" : finder.name} found the hidden word</> : "Nobody found the hidden word"}{" "}
              <b>{grid.hidden}</b>
              {finder && ` · +${HIDDEN_BONUS}`}
            </div>
          )}
        </div>
        <div className={styles.column}>
          {room.missed.length > 0 && (
            <section className={ui.panel}>
              <span className={styles.kicker}>Nobody called dibs on</span>
              <div style={{ marginTop: 8 }}>
                <Words words={room.missed} />
              </div>
            </section>
          )}
          {isHost ? (
            <div className={styles.buttons}>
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
          {room.gameId && (
            <Link className={styles.textLink} to={`/dibs/results/${room.gameId}`}>
              All words →
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
