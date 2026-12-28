// The reveal: everyone's answers with the same ones together, and the scores. Matches are found for the host, who has the
// final say: in Matching they drag answers together, in Unique they give each a ✓ or ✗. Then they move on.
import { useEffect, useState } from "react";
import type { RoomView } from "../protocol";
import { MODE_NAMES } from "../settings";
import { isPending } from "../../../lib/rooms/predict";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Hivemind.module.css";
import { Bet, Givers, type Group, GroupText, groupsOf, list, missedBy, type Pending, type Send } from "./roomParts";
import { Match } from "./Match";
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
  const matching = room.settings.mode === "match";
  const last = room.index + 1 === room.count;

  return (
    <>
      <section className={isHost && matching ? styles.table : ui.panel}>
        <div className={styles.head}>
          <span>
            Round {room.index + 1} of {room.count} · {MODE_NAMES[room.settings.mode]}
          </span>
        </div>
        <h2 className={styles.category}>{room.category}</h2>
        {!groups.length && <p className={ui.muted}>Nobody answered.</p>}
        {!isHost ? (
          <ul className={styles.groups}>
            {groups.map((g, i) => (
              <li key={g.id} className={`${styles.group} ${g.times ? styles.scored : ""}`} style={{ animationDelay: `${i * 0.12}s` }}>
                <GroupText group={g} />
                <span className={styles.givers}>
                  <Givers group={g} you={you} />
                </span>
              </li>
            ))}
          </ul>
        ) : matching ? (
          <Match groups={groups} you={you} onMatch={(home, group) => send({ type: "match", home, group })} />
        ) : (
          <Judge groups={groups} you={you} onRule={(playerId, scores) => send({ type: "rule", playerId, scores })} />
        )}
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

/** Unique, for the host: everyone's answer with a ✓ or ✗, like Betcha's judging. The same answers are next to each other. */
function Judge({ groups, you, onRule }: { groups: Group[]; you: string; onRule: (playerId: string, scores: boolean) => void }) {
  const players = groups.flatMap((g) => g.answers.flatMap((a) => a.players));
  return (
    <>
      {players.length > 0 && <p className={styles.goal}>Who was the only one to say it?</p>}
      <ul className={styles.judge}>
        {players.map((p) => (
          <li key={p.id} className={p.times ? styles.scored : ""}>
            <span className={styles.judgeText}>
              <b>{p.text}</b>
              <Bet player={p} you={you} />
            </span>
            <span className={styles.pair}>
              {[true, false].map((scores) => (
                <button
                  key={String(scores)}
                  type="button"
                  className={`${styles.rule} ${p.times > 0 !== scores ? "" : scores ? styles.yes : styles.no}`}
                  aria-label={`${p.name} ${scores ? "scores" : "doesn't score"}`}
                  aria-pressed={p.times > 0 === scores}
                  onClick={() => onRule(p.id, scores)}
                >
                  {scores ? "✓" : "✗"}
                </button>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
