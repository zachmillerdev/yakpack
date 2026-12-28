// The end of a face-off: "Time's up!", judging (open categories), then the result.
import { type CSSProperties, useEffect, useState } from "react";
import type { Faceoff, RoomView } from "../protocol";
import { ENDING_MS, TV_RESULT_MS } from "../settings";
import { nextFaceoff } from "../schedule";
import { endingText, namedLine } from "../lib/text";
import { useNow } from "../lib/useRoom";
import { isPending } from "../../../lib/rooms/predict";
import BusyButton from "../../../lib/ui/BusyButton";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Betcha.module.css";
import { CategoryTitle, colorOf, type Ctx, Dot, nameOf, player, VsBar } from "./roomParts";
import { Standings } from "./Standings";

/** For a moment as the naming ends, what to stamp over the race ("Time's up!", or "Got 'em!" when they named enough). */
export function useEnding(fo: Faceoff | null | undefined): string | null {
  const now = useNow(true);
  if (fo?.endedAt == null || now - fo.endedAt >= ENDING_MS) return null;
  return endingText(fo);
}

export function Judging({ room, fo, you, send, pending }: Ctx) {
  // The ones to decide (not on our list) go first. Fixed when judging starts, so a row doesn't jump when it's tapped.
  const [order] = useState(() => fo.named.map((_, i) => i).sort((x, y) => +(fo.marks[x] === true) - +(fo.marks[y] === true)));
  const judge = fo.judge === you;
  const counted = fo.marks.filter((m) => m === true).length;
  const left = fo.marks.filter((m) => m === null).length;
  const bid = fo.bid!.n;
  return (
    <section className={`${ui.panel} ${styles.stack} ${styles.goIn}`}>
      <VsBar room={room} fo={fo} />
      <CategoryTitle room={room} fo={fo} you={you} small noJudge />
      <p className={styles.judgeHead}>
        <Dot player={player(room, fo.judge)} />
        {judge ? "You're the judge" : `${nameOf(room, fo.judge)} is judging…`}
      </p>
      <ul className={styles.judgeRows}>
        {order.map((i) => {
          const mark = fo.marks[i];
          return (
            <li key={i} className={`${styles.judgeRow} ${mark === null ? styles.undecided : ""} ${mark === false ? styles.out : ""}`}>
              <span className={styles.judgeName}>{fo.named[i]}</span>
              <span className={styles.judgePair}>
                {(["yes", "no"] as const).map((k) => {
                  const counts = k === "yes";
                  const on = mark === counts;
                  const cls = `${styles.judgeBtn} ${on ? (counts ? styles.yes : styles.no) : ""}`;
                  const label = `${fo.named[i]} ${counts ? "counts" : "doesn't count"}`;
                  return judge ? (
                    <button
                      key={k}
                      type="button"
                      className={cls}
                      aria-label={label}
                      aria-pressed={on}
                      onClick={() => send({ type: "mark", index: i, counts })}
                    >
                      {counts ? "✓" : "✗"}
                    </button>
                  ) : (
                    <span key={k} className={cls} aria-hidden={!on}>
                      {counts ? "✓" : "✗"}
                    </span>
                  );
                })}
              </span>
            </li>
          );
        })}
      </ul>
      <div className={styles.judgeFoot}>
        <p className={styles.tally}>
          <b className={counted >= bid ? styles.good : styles.bad}>{counted}</b> counted, needs {bid}
        </p>
        {judge && (
          <BusyButton
            className={`${ui.btn} ${ui.primary} ${styles.wide}`}
            type="button"
            busy={isPending(pending, "judged")}
            disabled={left > 0}
            onClick={() => send({ type: "judged" })}
          >
            {left > 0 ? `${left} left to decide` : "Done judging"}
          </BusyButton>
        )}
      </div>
    </section>
  );
}

/** How long the host waits past the TV's stamp for it to say it's done, before Next comes on anyway. */
const TV_LATE_MS = 5_000;

function useTvDone(room: RoomView): boolean {
  const tv = room.screens > 0;
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!tv) return;
    const id = setTimeout(() => setLate(true), TV_RESULT_MS + TV_LATE_MS);
    return () => clearTimeout(id);
  }, [tv]);
  return !tv || room.revealDone || late;
}

export function Result({ room, fo, you, isHost, send, pending }: Ctx) {
  const tvDone = useTvDone(room);
  const r = fo.result!;
  const namer = player(room, fo.namer);
  const winner = player(room, r.winner);
  const bid = fo.bid!.n;
  const next = room.schedule[nextFaceoff(room.schedule, fo.index + 1, room.players)];
  const host = room.players.find((p) => p.isHost);
  const watchers = room.players.filter((p) => p.id !== fo.a && p.id !== fo.b);
  const line = `${namer?.id === you ? "You" : namer?.name} ${namedLine(r.got, bid)}${r.made ? "" : `. ${winner?.id === you ? "You" : winner?.name} called it!`}`;

  return (
    <>
      <section className={`${ui.panel} ${styles.stack} ${styles.goIn}`}>
        <VsBar room={room} fo={fo} />
        <div className={`${styles.verdict} ${r.made ? "" : styles.fail}`}>
          <span className={styles.stamp}>{r.made ? "Proved it" : "All talk"}</span>
          <p>{line}</p>
        </div>
        <ul className={styles.lines}>
          <li style={{ animationDelay: "0.55s" }}>
            <span className={styles.who}>
              <Dot player={winner} />
              {winner?.name}
            </span>
            <span className={styles.plus}>+{bid}</span>
          </li>
          {watchers.map((p, i) => {
            const bet = r.bets.find((b) => b.playerId === p.id);
            return (
              <li key={p.id} style={{ animationDelay: `${0.7 + i * 0.12}s` }}>
                <span className={styles.who}>
                  <Dot player={p} />
                  {bet ? `${p.name}'s bet` : p.name}
                </span>
                {bet ? (
                  <span className={bet.points > 0 ? styles.plus : styles.minus}>
                    {bet.points > 0 ? `+${bet.points}` : `−${-bet.points}`}
                  </span>
                ) : (
                  <span className={ui.muted}>No bet</span>
                )}
              </li>
            );
          })}
        </ul>
        {fo.named.length > 0 && (
          <div className={styles.missed} style={{ "--c": colorOf(namer) } as CSSProperties}>
            <span className={styles.kicker}>Named</span>
            <div className={styles.chips}>
              {fo.named.map((a, i) => {
                const out = fo.marks[i] === false;
                return (
                  <span
                    key={a}
                    className={`${styles.chipIn} ${out ? styles.chipOut : styles.chipYes} ${r.early && r.made && i === fo.named.length - 1 ? styles.chipLast : ""}`}
                  >
                    <span aria-hidden="true">{out ? "✗ " : "✓ "}</span>
                    {a}
                    {out && <span className={ui.srOnly}> (ruled out)</span>}
                  </span>
                );
              })}
            </div>
          </div>
        )}
        {r.missed.length > 0 && (
          <div className={styles.missed}>
            <span className={styles.kicker}>Missed</span>
            <div className={styles.chips}>
              {r.missed.slice(0, 12).map((m) => (
                <span key={m} className={styles.chipMiss}>
                  {m}
                </span>
              ))}
              {r.missed.length > 12 && <span className={styles.chipMiss}>+{r.missed.length - 12}</span>}
            </div>
          </div>
        )}
        <div className={styles.startRow}>
          {isHost ? (
            <BusyButton
              className={`${ui.btn} ${ui.primary} ${styles.wide}`}
              type="button"
              busy={isPending(pending, "next")}
              disabled={!tvDone}
              onClick={() => send({ type: "next" })}
            >
              {!next ? "See final standings" : `Next: ${nameOf(room, next.a)} vs ${nameOf(room, next.b)}`}
            </BusyButton>
          ) : (
            <span className={ui.muted}>Waiting for {host?.name ?? "the host"} to go on…</span>
          )}
        </div>
      </section>
      <Standings room={room} you={you} title="Standings" />
    </>
  );
}
