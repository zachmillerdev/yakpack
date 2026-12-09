// Offside on a TV (the /tv page): the room, big, for everyone to watch while their phones pick. The round and its rule,
// the clock and who's picked (never who: that waits for the reveal), then the reveal as a VAR check (lib/var.ts): each
// pick in turn, lowest points first, "Checking…" and then the call, then the best answer, then the scoreboard. Phones
// wait for it ("Watch the TV"). It plays the room's sounds; phones have none of their own.
import { useEffect, useRef, useState } from "react";
import type { MovedMessage } from "../../../lib/rooms/switch";
import { PLAYER_COLORS, type Answer, type PublicPlayer, type RoomView, type ShownPick } from "../protocol";
import { STATS, shortCount } from "../settings";
import { getPlayer, questionTitle, ruleCell, ruleHeading, type Round } from "../data";
import { CALL_MS, CHECK_MS, checkOrder, varMs } from "../lib/var";
import { useNow, useRoomScreen } from "../lib/useRoom";
import { useTicks } from "../../ballpark/lib/useSounds";
import { onsideStep, play, prepare } from "../../../lib/sound";
import { TvConnecting, TvJoin, TvJoinQr, TvLeave, TvStage } from "../../../lib/rooms/tv/TvStage";
import Reconnecting from "../../ballpark/components/Reconnecting";
import SoundToggle from "../../ballpark/components/SoundToggle";
import Medal, { medalPlaces } from "../../ballpark/components/Medal";
import { pickIsOffside, ruleTitle } from "./Parts";
import ui from "../../ballpark/components/ui.module.css";
import tv from "./Tv.module.css";
import HostCrown from "../../../lib/rooms/HostCrown";

/** The last seconds of a round tick, while anyone's still to pick. */
const FINAL_SECONDS = 5;

interface Props {
  code: string;
  /** Back to the games: the room's gone (`no_room`), or the host disconnected this TV (`kicked`). */
  onExit: (reason?: "no_room" | "kicked") => void;
  /** The host switched the room to another game: show that game's room instead. */
  onMoved: (moved: MovedMessage) => void;
}

export default function OffsideTv({ code, onExit, onMoved }: Props) {
  const { room, status, error, moved, send } = useRoomScreen(code);
  useRoomSounds(room);
  useEffect(() => {
    if (moved) onMoved(moved);
  }, [moved, onMoved]);
  useEffect(() => {
    if (error) onExit(error === "kicked" ? "kicked" : "no_room");
  }, [error, onExit]);

  if (!room) return <TvConnecting code={code} failed={status === "closed"} />;
  const playing = room.phase === "question" || room.phase === "reveal";

  return (
    <>
      {status === "reconnecting" && <Reconnecting onLeave={() => onExit()} />}
      <TvStage>
        <header className={tv.head}>
          <span className={tv.brand}>Offside</span>
          <span className={tv.headRight}>
            {playing && (
              <span>
                Round <span className={ui.digits}>{room.index + 1}</span> of {room.count}
              </span>
            )}
            {/* The lobby shows the code (and the QR code) big already. */}
            {room.phase !== "lobby" && <TvJoinQr game="offside" code={room.code} />}
            {room.phase !== "lobby" && (
              <span>
                Room <span className={`${ui.digits} ${ui.code}`}>{room.code}</span>
              </span>
            )}
            <SoundToggle />
            <TvLeave onLeave={() => onExit()} />
          </span>
        </header>
        {room.phase === "lobby" && <TvLobby room={room} />}
        {room.phase === "question" && <TvQuestion key={room.index} room={room} />}
        {room.phase === "reveal" && <TvReveal key={room.index} room={room} onDone={() => send({ type: "revealDone" })} />}
        {room.phase === "over" && <TvFinal room={room} />}
      </TvStage>
    </>
  );
}

/** Offside's own sounds, recorded ahead of time so a TV's slow browser doesn't stutter the first time each plays. */
const OFFSIDE_SOUNDS = ["kickOff", "flagUp", "onside", "drumRoll", "fullTime"] as const;

/**
 * The room's sounds: someone joining, the kick-off whistle, the next round, and the full-time whistle. (The reveal
 * plays its own, as it goes.)
 */
function useRoomSounds(room: RoomView | null): void {
  const previous = useRef<RoomView | null>(null);
  useEffect(() => prepare([...OFFSIDE_SOUNDS]), []);
  useEffect(() => {
    const before = previous.current;
    previous.current = room;
    if (!room || !before || before === room) return;
    if (room.phase === "lobby" && before.phase === "lobby" && room.players.length > before.players.length) play("join");
    else if (room.phase === "question" && before.phase !== "question") play(before.phase === "reveal" ? "next" : "kickOff");
    else if (room.phase === "over" && before.phase !== "over") play("fullTime");
  }, [room]);
}

const dot = (p: PublicPlayer) => (
  <span className={tv.dot} style={{ background: PLAYER_COLORS[p.color % PLAYER_COLORS.length] }} aria-hidden="true" />
);

function TvLobby({ room }: { room: RoomView }) {
  const host = room.players.find((p) => p.isHost);
  const { questions, seconds } = room.settings;
  return (
    <div className={tv.center}>
      <TvJoin game="offside" code={room.code} />
      <ul className={tv.chips} aria-label="Players">
        {room.players.map((p) => (
          <li key={p.id} className={p.connected ? "" : tv.away}>
            {dot(p)}
            {p.name}
            {p.isHost && <HostCrown />}
          </li>
        ))}
      </ul>
      <p className={tv.foot}>
        {host ? `Waiting for ${host.name} to start` : "Waiting for players"} · {questions} rounds ·{" "}
        {seconds ? `${seconds}s each` : "no time limit"}
      </p>
    </div>
  );
}

/** The round, big, its rule in referee yellow, the clock, and who's picked (not who: that waits for the reveal). */
function TvQuestion({ room }: { room: RoomView }) {
  const q = room.question!;
  const now = useNow(room.deadline != null);
  const secondsLeft = room.deadline ? Math.max(0, Math.ceil((room.deadline - now) / 1000)) : null;
  const players = room.players.filter((p) => p.connected || p.answered);
  const picked = players.filter((p) => p.answered).length;
  useTicks(secondsLeft, secondsLeft != null && secondsLeft <= FINAL_SECONDS && picked < players.length);
  return (
    <div className={tv.center}>
      <h2 className={tv.title}>{questionTitle(q)}</h2>
      <p className={tv.rule}>{ruleTitle(q)}</p>
      {room.deadline && secondsLeft != null && (
        <div className={tv.clock}>
          <div className={tv.timer} aria-hidden="true">
            <i style={{ width: `${(100 * secondsLeft) / (room.settings.seconds || 1)}%` }} />
          </div>
          <span className={`${ui.digits} ${tv.secs} ${secondsLeft <= FINAL_SECONDS ? tv.low : ""}`} role="timer" aria-label="Time left">
            0:{String(secondsLeft).padStart(2, "0")}
          </span>
        </div>
      )}
      <ul className={tv.chips} aria-label="Picked">
        {players.map((p) => (
          <li key={p.id} className={p.answered ? tv.locked : tv.thinking}>
            {dot(p)}
            {p.name}
            <span className={tv.check} aria-label={p.answered ? "picked" : "thinking"}>
              {p.answered ? "✓" : "…"}
            </span>
          </li>
        ))}
      </ul>
      <p className={tv.foot}>
        {picked} of {players.length} picked
      </p>
    </div>
  );
}

/** A pick's numbers: what counts, and its rule column (red when that's what puts it offside). */
function Numbers({ pick, q, offside }: { pick: ShownPick; q: Round; offside: boolean }) {
  const player = getPlayer(pick.id);
  const rule = q.filter != null ? (player ? ruleCell(player, q) : "?") : shortCount(pick.limited ?? 0, q.limited);
  return (
    <span className={tv.numbers}>
      <span>{shortCount(pick.most, q.most)}</span>
      <span className={offside ? tv.bad : ""}>{rule}</span>
    </span>
  );
}

/** How long the reveal's been going, in steps of the check (lib/var.ts). */
function useElapsed(): number {
  const start = useRef(Date.now());
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setElapsed(Date.now() - start.current), 100);
    return () => clearInterval(id);
  }, []);
  return elapsed;
}

/** The VAR check: each pick in turn ("Checking…", then the call), the best answer, then the scoreboard. */
function TvReveal({ room, onDone }: { room: RoomView; onDone: () => void }) {
  const q = room.question!;
  const order = checkOrder(room.answers);
  const elapsed = useElapsed();
  const step = CHECK_MS + CALL_MS;
  const done = elapsed >= varMs(order.length);
  const at = Math.floor(elapsed / step);
  const checking = elapsed % step < CHECK_MS;
  const showingBest = !done && at >= order.length;

  // The call's sound, as each pick is given or flagged; the best answer's as it shows.
  const called = !checking && at < order.length ? order[at] : null;
  const lastCall = useRef<Answer | null>(null);
  useEffect(() => {
    if (!called || lastCall.current === called) return;
    lastCall.current = called;
    if (!called.pick) return;
    if (pickIsOffside(called.pick, q)) play("flagUp");
    else play("onside", { step: onsideStep(called.points) });
  }, [called, q]);
  useEffect(() => {
    if (showingBest) play("drumRoll");
  }, [showingBest]);

  // Tell the room once the check's over, so the host's Next round comes on just as the scoreboard shows.
  const told = useRef(false);
  useEffect(() => {
    if (!done || told.current) return;
    told.current = true;
    onDone();
  }, [done, onDone]);

  if (done) return <TvBoard room={room} />;
  const byId = new Map(room.players.map((p) => [p.id, p]));
  const current = showingBest ? null : order[at];
  const who = current ? byId.get(current.playerId) : undefined;
  return (
    <div className={tv.var}>
      <p className={tv.small}>
        {questionTitle(q)} · <span className={tv.smallRule}>{ruleTitle(q)}</span>
      </p>
      <div className={tv.varRow}>
        <div className={tv.monitor} aria-live="polite">
          {current ? (
            <>
              <span className={tv.monitorLabel}>
                {who && dot(who)}
                {who?.name ?? "Someone"} picked
              </span>
              <span className={tv.monitorName}>{current.pick?.name ?? "Nobody"}</span>
              {checking ? (
                <span className={tv.checking}>Checking…</span>
              ) : (
                <>
                  {current.pick && <Numbers pick={current.pick} q={q} offside={pickIsOffside(current.pick, q)} />}
                  <Call answer={current} q={q} />
                </>
              )}
            </>
          ) : (
            <>
              <span className={tv.monitorLabel}>Best answer</span>
              <span className={tv.monitorName}>{room.best?.name}</span>
              {room.best && <Numbers pick={room.best} q={q} offside={false} />}
            </>
          )}
        </div>
        <ol className={tv.sofar} aria-label="Checked">
          {order.map((a, i) => {
            const p = byId.get(a.playerId);
            const checked = i < at || (i === at && !checking) || showingBest;
            const offside = !!a.pick && pickIsOffside(a.pick, q);
            return (
              <li key={a.playerId} className={!checked ? tv.next : offside ? tv.flagged : ""}>
                <span className={tv.sofarWho}>
                  {p && dot(p)}
                  <span className={tv.name}>
                    {checked ? `${p?.name ?? "Someone"} · ${a.pick?.name ?? "no pick"}` : (p?.name ?? "Someone")}
                  </span>
                </span>
                {checked && <span className={`${ui.digits} ${tv.plus}`}>+{a.points}</span>}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

/** The call on a pick: onside (its points), offside (nothing), or no pick. */
function Call({ answer, q }: { answer: Answer; q: Round }) {
  if (!answer.pick) return <span className={`${tv.call} ${tv.callNone}`}>No pick · +0</span>;
  if (!pickIsOffside(answer.pick, q)) return <span className={`${tv.call} ${tv.callOn}`}>✓ Onside · +{answer.points}</span>;
  return <span className={`${tv.call} ${tv.callOff}`}>🚩 Offside · +{answer.points}</span>;
}

/** After the check: the best answer, and everyone's pick and points, ranked by total. */
function TvBoard({ room }: { room: RoomView }) {
  const q = room.question!;
  const byId = new Map(room.players.map((p) => [p.id, p]));
  const rows = room.answers
    .flatMap((a) => {
      const p = byId.get(a.playerId);
      return p ? [{ ...a, player: p }] : [];
    })
    .sort((a, b) => b.player.score - a.player.score || b.points - a.points || a.player.name.localeCompare(b.player.name));
  const host = room.players.find((p) => p.isHost);
  const last = room.index + 1 >= room.count;
  return (
    <div className={tv.var}>
      <p className={tv.small}>
        {questionTitle(q)} · <span className={tv.smallRule}>{ruleTitle(q)}</span>
      </p>
      {room.best && (
        <div className={tv.best}>
          <span className={tv.monitorLabel}>Best answer</span>
          <span className={tv.bestName}>{room.best.name}</span>
          <Numbers pick={room.best} q={q} offside={false} />
        </div>
      )}
      <table className={`${tv.board} ${rows.length > 6 ? tv.tight : ""}`}>
        <thead>
          <tr>
            <th>#</th>
            <th>Player</th>
            <th>Pick</th>
            <th className={tv.num}>{STATS[q.most].short}</th>
            <th className={tv.num}>{ruleHeading(q)}</th>
            <th className={tv.num}>Round</th>
            <th className={tv.num}>Total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const offside = !!r.pick && pickIsOffside(r.pick, q);
            const player = r.pick ? getPlayer(r.pick.id) : undefined;
            return (
              <tr key={r.playerId} className={offside ? tv.rowOff : ""}>
                <td className={`${ui.digits} ${tv.rank}`}>{1 + rows.filter((o) => o.player.score > r.player.score).length}</td>
                <td>
                  <span className={tv.player}>
                    {dot(r.player)}
                    <span className={tv.name}>{r.player.name}</span>
                  </span>
                </td>
                <td className={r.pick ? "" : tv.muted}>
                  {r.pick ? r.pick.name : "No pick"}
                  {offside && <span className={tv.flag}>🚩</span>}
                </td>
                <td className={`${tv.num} ${ui.digits}`}>{r.pick ? r.pick.most.toLocaleString("en-US") : ""}</td>
                <td className={`${tv.num} ${ui.digits} ${offside ? tv.bad : ""}`}>
                  {r.pick ? (q.filter != null ? (player ? ruleCell(player, q) : "?") : (r.pick.limited ?? 0).toLocaleString("en-US")) : ""}
                </td>
                <td className={`${tv.num} ${tv.plus}`}>+{r.points}</td>
                <td className={`${tv.num} ${ui.digits} ${tv.total}`}>{r.player.score}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className={tv.foot}>
        Waiting for {host?.name ?? "the host"} to {last ? "show the final standings" : "start the next round"}
      </p>
    </div>
  );
}

function TvFinal({ room }: { room: RoomView }) {
  const sorted = [...room.players].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  const places = medalPlaces(sorted.map((p) => p.score));
  const top = sorted[0];
  const tie = sorted.length > 1 && sorted[1].score === top?.score;
  const host = room.players.find((p) => p.isHost);
  return (
    <div className={tv.center}>
      <span className={ui.label}>Full time</span>
      <h2 className={tv.winner}>{!top || top.score === 0 ? "Full time!" : tie ? "It's a tie! 🎉" : `${top.name} wins! 🎉`}</h2>
      <ol className={`${tv.standings} ${sorted.length > 6 ? tv.tight : ""}`}>
        {sorted.map((p, i) => {
          const place = places[i];
          return (
            <li key={p.id} className={place === 1 ? tv.first : ""}>
              <span className={tv.medal}>{place ? <Medal place={place} size={26} /> : dot(p)}</span>
              <span className={tv.name}>{p.name}</span>
              <span className={`${ui.digits} ${tv.pts}`}>{p.score}</span>
            </li>
          );
        })}
      </ol>
      <p className={tv.foot}>Waiting for {host?.name ?? "the host"} to start the next game…</p>
    </div>
  );
}
