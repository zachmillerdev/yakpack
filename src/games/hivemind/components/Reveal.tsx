// The reveal: everyone's answers with the same ones together, and the scores. Matches are found for the host, who has the
// final say (a ✓ or ✗ for each player, and which answers are the same), then moves on.
import { useEffect, useState } from "react";
import type { RoomView } from "../protocol";
import { MODE_NAMES } from "../settings";
import { isPending } from "../../../lib/rooms/predict";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Hivemind.module.css";
import { Giver, type Group, GroupText, groupsOf, list, missedBy, type Pending, type Send } from "./roomParts";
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
            <li key={g.id} className={`${styles.group} ${g.times ? styles.scored : ""}`} style={{ animationDelay: `${i * 0.12}s` }}>
              {isHost ? (
                <HostGroup
                  group={g}
                  others={groups.filter((o) => o !== g)}
                  matching={room.settings.mode === "match"}
                  you={you}
                  send={send}
                />
              ) : (
                <>
                  <GroupText group={g} />
                  <ul className={styles.givers}>
                    {g.players.map((p) => (
                      <li key={p.id}>
                        <Giver player={p} you={you} />
                      </li>
                    ))}
                  </ul>
                </>
              )}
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

/** Scrolls the choices clear of the Next bar when they open. */
const showAll = (el: HTMLElement | null) => el?.scrollIntoView({ block: "nearest" });

interface HostGroupProps {
  group: Group;
  others: Group[];
  matching: boolean;
  you: string;
  send: Send;
}

/**
 * One answer as the host sees it: a ✓ and ✗ for each player, and in Matching, "Same as…" to join it to another answer. A ✓
 * for someone who matched nobody asks the same, and it's off if there's nobody left they could match.
 */
function HostGroup({ group: g, others, matching, you, send }: HostGroupProps) {
  const [asking, setAsking] = useState(false);
  const alone = g.players.length === 1;
  const canJoin = matching && others.length > 0;
  const rule = (playerId: string, scores: boolean) => {
    const ask = scores && canJoin && alone && !g.times;
    setAsking(ask);
    if (!ask) send({ type: "rule", playerId, scores });
  };
  /** A ✓ would do something: they score already, they'd match someone in the group, or there's another answer to join. */
  const canScore = (p: Group["players"][number]) =>
    !matching || p.times > 0 || (alone ? canJoin : g.players.some((o) => o !== p && !o.out));
  return (
    <>
      <div className={styles.groupHead}>
        <GroupText group={g} />
        {canJoin && !asking && (
          <button type="button" className={styles.link} aria-label={`${g.text} is the same as…`} onClick={() => setAsking(true)}>
            Same as…
          </button>
        )}
        {g.joined && !asking && (
          <button
            type="button"
            className={styles.link}
            aria-label={`Split up ${g.text}`}
            onClick={() => send({ type: "split", group: g.id })}
          >
            Split up
          </button>
        )}
      </div>
      <ul className={styles.rulings}>
        {g.players.map((p) => (
          <li key={p.id}>
            <Giver player={p} you={you} />
            <span className={styles.pair}>
              {[true, false].map((scores) => (
                <button
                  key={String(scores)}
                  type="button"
                  className={`${styles.rule} ${p.times > 0 !== scores ? "" : scores ? styles.yes : styles.no}`}
                  aria-label={`${p.name} ${scores ? "scores" : "doesn't score"}`}
                  aria-pressed={p.times > 0 === scores}
                  disabled={scores && !canScore(p)}
                  onClick={() => rule(p.id, scores)}
                >
                  {scores ? "✓" : "✗"}
                </button>
              ))}
            </span>
          </li>
        ))}
      </ul>
      {asking && canJoin && (
        <div ref={showAll} className={styles.same} role="group" aria-label={`${g.text} is the same as`}>
          <p>Same as…</p>
          {others.map((o) => (
            <button key={o.id} type="button" onClick={() => send({ type: "join", group: g.id, to: o.id })}>
              {o.text}
            </button>
          ))}
          <button type="button" className={styles.link} onClick={() => setAsking(false)}>
            Cancel
          </button>
        </div>
      )}
    </>
  );
}
