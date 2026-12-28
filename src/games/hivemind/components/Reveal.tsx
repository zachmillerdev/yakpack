// The reveal: everyone's answers with the same ones together, and the scores. The host can join answers that mean the
// same, split ones that don't, and rule out ones that don't fit, then moves on.
import { useEffect, useState } from "react";
import type { RoomView } from "../protocol";
import type { Fix } from "../rules";
import { MODE_NAMES } from "../settings";
import { isPending } from "../../../lib/rooms/predict";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Hivemind.module.css";
import { type Group, GroupPlayers, groupsOf, list, missedBy, type Pending, type Send } from "./roomParts";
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
  const [chosen, setChosen] = useState<string | null>(null);
  const picked = isHost ? groups.find((g) => g.id === chosen) : undefined;
  const [canNext, setCanNext] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setCanNext(true), NEXT_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  const fix = (f: Fix) => {
    send({ type: "fix", fix: f });
    setChosen(null);
  };
  const tap = (g: Group) => {
    if (!picked) setChosen(g.id);
    else if (picked.id === g.id) setChosen(null);
    else fix({ type: "join", group: g.id, to: picked.id });
  };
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
        {!groups.length && <p className={ui.muted}>Nobody answered.</p>}
        <ul className={styles.groups}>
          {groups.map((g, i) => {
            const body = (
              <>
                <span className={styles.groupText}>{g.text}</span>
                <GroupPlayers group={g} you={you} />
              </>
            );
            const look = `${styles.group} ${g.scores ? styles.scored : ""} ${g.counts ? "" : styles.ruledOut} ${picked?.id === g.id ? styles.picked : picked ? styles.joinable : ""}`;
            return (
              <li key={g.id} style={{ animationDelay: `${i * 0.12}s` }}>
                {isHost ? (
                  <button className={look} type="button" aria-pressed={picked?.id === g.id} onClick={() => tap(g)}>
                    {body}
                  </button>
                ) : (
                  <div className={look}>{body}</div>
                )}
                {picked?.id === g.id && (
                  <div className={styles.fixes}>
                    {groups.length > 1 && <p>Tap another to join them.</p>}
                    <button
                      className={`${ui.btn} ${styles.small}`}
                      type="button"
                      onClick={() => fix({ type: "count", group: g.id, counts: !g.counts })}
                    >
                      {g.counts ? "Doesn't count" : "Counts"}
                    </button>
                    {g.players.length > 1 && (
                      <button className={`${ui.btn} ${styles.small}`} type="button" onClick={() => fix({ type: "split", group: g.id })}>
                        Split up
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {missed.length > 0 && groups.length > 0 && (
          <p className={styles.missed}>No answer from {list(missed.map((p) => (p.id === you ? "you" : p.name)))}</p>
        )}
        {isHost && groups.length > 0 && !picked && <p className={styles.hint}>Tap an answer to join it with another, or rule it out.</p>}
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
