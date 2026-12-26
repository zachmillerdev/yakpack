// The start of a face-off: who's playing and the category, then the bidding.
import { type CSSProperties, useState } from "react";
import { BID_SECONDS } from "../settings";
import BusyButton from "../../../lib/ui/BusyButton";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Betcha.module.css";
import { CategoryTitle, Clock, colorOf, type Ctx, Dot, player, type Send, Ticket, VsBar } from "./roomParts";

export function Intro({ room, fo, you }: Ctx) {
  const a = player(room, fo.a);
  const b = player(room, fo.b);
  const sitting = room.players.length > 2 && fo.a !== you && fo.b !== you;
  return (
    <section className={`${ui.panel} ${styles.intro}`}>
      <span className={`${styles.kicker} ${styles.fadeIn}`}>
        Face-off {fo.index + 1} of {fo.count}
      </span>
      <div className={styles.slam}>
        <span className={`${styles.slamName} ${styles.slamLeft}`} style={{ "--c": colorOf(a) } as CSSProperties}>
          {fo.a === you ? "You" : a?.name}
        </span>
        <span className={styles.slamVs}>vs</span>
        <span className={`${styles.slamName} ${styles.slamRight}`} style={{ "--c": colorOf(b) } as CSSProperties}>
          {fo.b === you ? "You" : b?.name}
        </span>
      </div>
      <div className={styles.reveal}>
        <CategoryTitle room={room} fo={fo} you={you} />
      </div>
      <p className={`${styles.introNote} ${styles.revealLate}`}>
        {sitting ? "You're sitting this one out. Get a bet ready." : `${fo.a === you ? "You bid" : `${a?.name} bids`} first.`}
      </p>
    </section>
  );
}

export function Bidding({ room, fo, you, send, sending }: Ctx) {
  // Which button was pressed, so only it shows a spinner while the server answers.
  const [pressed, setPressed] = useState<"bid" | "prove" | null>(null);
  const press = (key: "bid" | "prove", msg: Parameters<Send>[0]) => {
    setPressed(key);
    send(msg);
  };
  const yours = fo.turn === you;
  const min = (fo.bid?.n ?? 0) + 1;
  const [n, setN] = useState(min);
  // A new bid from the other player: start from just above it.
  const [lastMin, setLastMin] = useState(min);
  if (lastMin !== min) {
    setLastMin(min);
    setN(min);
  }
  const other = fo.bid ? player(room, fo.bid.by) : null;
  const turn = player(room, fo.turn);
  const maxed = min > fo.maxBid;

  return (
    <section className={`${ui.panel} ${styles.stack}`}>
      <VsBar room={room} fo={fo} />
      <CategoryTitle room={room} fo={fo} you={you} />
      <Ticket room={room} fo={fo} you={you} />
      {yours ? (
        <div key={`turn${min}`} className={`${styles.yourTurn} ${styles.slideUp}`}>
          {!maxed && (
            <>
              <span className={styles.kicker}>{fo.bid ? "Raise to" : "Your bid"}</span>
              <div className={styles.stepper}>
                <button type="button" className={styles.pm} aria-label="Fewer" disabled={n <= min} onClick={() => setN(n - 1)}>
                  −
                </button>
                <span key={n} className={`${styles.big} ${styles.tick}`}>
                  {n}
                </span>
                <button type="button" className={styles.pm} aria-label="More" disabled={n >= fo.maxBid} onClick={() => setN(n + 1)}>
                  +
                </button>
              </div>
              <BusyButton
                className={`${ui.btn} ${ui.primary} ${styles.wide}`}
                type="button"
                busy={sending && pressed === "bid"}
                onClick={() => press("bid", { type: "bid", n })}
              >
                Betcha I can name {n}
              </BusyButton>
            </>
          )}
          {fo.bid && fo.bid.by !== you && (
            <BusyButton
              className={`${ui.btn} ${styles.prove} ${styles.wide}`}
              type="button"
              busy={sending && pressed === "prove"}
              onClick={() => press("prove", { type: "prove" })}
            >
              Prove it, {other?.name}!
            </BusyButton>
          )}
        </div>
      ) : (
        <p className={styles.waiting}>
          <Dot player={turn} />
          {turn?.name} is thinking…
        </p>
      )}
      <Clock deadline={fo.deadline} seconds={BID_SECONDS} color={colorOf(turn)} />
      {yours && <p className={styles.small}>Out of time: {fo.bid ? "it's a Prove it." : "you bid 1."}</p>}
    </section>
  );
}
