// The reveal: everyone's answers with the same ones together, and the scores. Matches are found for the host, who has the
// final say on who scores (a ✓ or ✗ for each player), then moves on.
import { useEffect, useState } from "react";
import type { RoomView } from "../protocol";
import { MODE_NAMES } from "../settings";
import { isPending } from "../../../lib/rooms/predict";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Hivemind.module.css";
import { Giver, groupsOf, list, missedBy, type Pending, type Send } from "./roomParts";
import { Standings } from "./Standings";

/** Next ignores taps for this long, so a double tap on Lock in can't skip the reveal. */
const NEXT_AFTER_MS = 900;

interface Props {
  room: RoomView;
  you: string;
  isHost: boolean;
  send: Send;
  pending: Pending;
}

export function Reveal({ room, you, isHost, send, pending }: Props) {
  const groups = groupsOf(room);
  const missed = missedBy(room);
  const [canNext, setCanNext] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setCanNext(true), NEXT_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  const last = room.index + 1 === room.count;

  return (
    <>
      <section className={ui.panel}>
        <div className={styles.head}>
          <span>
            Round {room.index + 1} of {room.count} · {MODE_NAMES[room.settings.mode]}
          </span>
        </div>
        <h2 className={styles.category}>{room.category}</h2>
        {!groups.length ? (
          <p className={ui.muted}>Nobody answered.</p>
        ) : (
          isHost && <p className={styles.goal}>Who scores? You have the final say.</p>
        )}
        <ul className={styles.groups}>
          {groups.map((g, i) => (
            <li
              key={g.id}
              className={`${styles.group} ${g.players.some((p) => p.scores) ? styles.scored : ""}`}
              style={{ animationDelay: `${i * 0.12}s` }}
            >
              <span className={styles.groupText}>{g.text}</span>
              <ul className={isHost ? styles.rulings : styles.givers}>
                {g.players.map((p) => (
                  <li key={p.id}>
                    <Giver player={p} you={you} />
                    {isHost && (
                      <span className={styles.pair}>
                        {[true, false].map((scores) => (
                          <button
                            key={String(scores)}
                            type="button"
                            className={`${styles.rule} ${p.scores !== scores ? "" : scores ? styles.yes : styles.no}`}
                            aria-label={`${p.name} ${scores ? "scores" : "doesn't score"}`}
                            aria-pressed={p.scores === scores}
                            onClick={() => send({ type: "rule", playerId: p.id, scores })}
                          >
                            {scores ? "✓" : "✗"}
                          </button>
                        ))}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        {missed.length > 0 && groups.length > 0 && (
          <p className={styles.missed}>No answer from {list(missed.map((p) => (p.id === you ? "you" : p.name)))}</p>
        )}
      </section>
      <Standings room={room} you={you} title="Scores" />
      <div className={styles.nextBar}>
        {isHost ? (
          <button
            className={`${ui.btn} ${ui.primary}`}
            type="button"
            disabled={!canNext || isPending(pending, "next")}
            onClick={() => send({ type: "next" })}
          >
            {last ? "Final scores" : "Next round"}
          </button>
        ) : (
          <p>Waiting for {room.players.find((p) => p.isHost)?.name ?? "the host"}</p>
        )}
      </div>
    </>
  );
}
