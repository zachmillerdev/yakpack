// The standings in a Wildcard room, after each round and at the end.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";
import type { RoomView } from "../protocol";
import { TIERS, tierOfPoints } from "../settings";
import { getCategory } from "../categories";
import { places } from "../lib/reveal";
import PlayingCard from "./PlayingCard";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Wildcard.module.css";
import r from "./Room.module.css";
import { Dot, type Send, stillMotion } from "./roomParts";

/** The standings race: rows start in the order before the round, the points count in, then they slide into place. */
const RACE_AT = 400;
const COUNT_MS = 600;
const RACE_STAGGER = 150;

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

export function Over({ room, you, isHost, send }: { room: RoomView; you: string; isHost: boolean; send: Send }) {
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
