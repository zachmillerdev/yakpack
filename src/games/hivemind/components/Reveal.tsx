// The reveal: everyone's answers with the same ones together. Matches are found for the host, who has the
// final say: in Matching they drag answers together, in Unique they give each a ✓ or ✗. Then they move on.
import type { RoomView } from "../protocol";
import { MODE_NAMES } from "../settings";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Hivemind.module.css";
import { Bet, Givers, type Group, GroupText, groupsOf, Hex, list, missedBy, NextBar, type Pending, type Send, WatchTv } from "./roomParts";
import { Match } from "./Match";
import { useSettled } from "../../../lib/rooms/NextBar";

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
  const mine = groups.flatMap((g) => g.answers.flatMap((a) => a.players)).find((p) => p.id === you);
  const matching = room.settings.mode === "match";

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
        {!isHost && room.screens > 0 ? (
          <>
            <WatchTv />
            {mine && (
              <p className={styles.yours}>
                You said “{mine.text}”
                <Hex className={mine.times ? styles.hexWon : styles.hexLost}>
                  <span className={ui.srOnly}>bet </span>
                  {mine.bet}
                </Hex>
                {mine.times > 0 && <span className={styles.gain}>+{mine.bet * mine.times}</span>}
              </p>
            )}
          </>
        ) : !isHost ? (
          <ul className={styles.groups}>
            {groups.map((g, i) => (
              <li key={g.id} className={`${styles.group} ${g.times ? styles.scored : ""}`} style={{ animationDelay: `${i * 0.12}s` }}>
                <GroupText group={g} mode={room.settings.mode} />
                <span className={styles.givers}>
                  <Givers group={g} you={you} />
                </span>
              </li>
            ))}
          </ul>
        ) : matching ? (
          <Match
            groups={groups}
            you={you}
            onMatch={(home, group) => send({ type: "match", home, group })}
            onCount={(home, counts) => send({ type: "count", home, counts })}
          />
        ) : (
          <Judge groups={groups} you={you} onRule={(playerId, scores) => send({ type: "rule", playerId, scores })} />
        )}
        {missed.length > 0 && groups.length > 0 && (
          <p className={styles.missed}>No answer from {list(missed.map((p) => (p.id === you ? "you" : p.name)))}</p>
        )}
      </section>
      <NextBar room={room} isHost={isHost} send={send} pending={pending}>
        {room.index + 1 === room.count ? "Final scores" : "Done"}
      </NextBar>
    </>
  );
}

/** Unique, for the host: everyone's answer with a ✓ or ✗, like Betcha's judging. The same answers are next to each other. */
function Judge({ groups, you, onRule }: { groups: Group[]; you: string; onRule: (playerId: string, scores: boolean) => void }) {
  const players = groups.flatMap((g) => g.answers.flatMap((a) => a.players));
  const settled = useSettled();
  return (
    <>
      {players.length > 0 && <p className={styles.goal}>Give ✗ to answers that mean the same.</p>}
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
                  aria-disabled={!settled}
                  // (Tapping the one that's already picked changes nothing.)
                  onClick={() => settled && p.times > 0 !== scores && onRule(p.id, scores)}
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
