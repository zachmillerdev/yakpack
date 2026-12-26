// The players sitting out bet on whether the one naming will make it.
import { type CSSProperties, useState } from "react";
import type { Faceoff, RoomView } from "../protocol";
import { BET_POINTS, BET_SECONDS } from "../settings";
import BusyButton from "../../../lib/ui/BusyButton";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Betcha.module.css";
import { CategoryTitle, Clock, colorOf, type Ctx, nameOf, player, Ticket, VsBar } from "./roomParts";

/** "Bob: Prove it!", across the top, as the bidding ends. */
export function ProveBanner({ room, fo }: { room: RoomView; fo: Faceoff }) {
  return (
    <div className={styles.banner} style={{ "--c": colorOf(player(room, fo.caller)) } as CSSProperties}>
      <span>{nameOf(room, fo.caller)}:</span> “Prove it!”
    </div>
  );
}

export function Betting({ room, fo, you, send, sending }: Ctx) {
  // Which bet was pressed, so only it shows a spinner while the server answers.
  const [pressed, setPressed] = useState<boolean | null | undefined>(undefined);
  const bet = (makes: boolean | null) => {
    setPressed(makes);
    send({ type: "bet", makes });
  };
  const namer = nameOf(room, fo.namer);
  const bid = fo.bid!.n;
  const mine = fo.bets.find((b) => b.playerId === you);
  const watching = room.players.filter((p) => p.id !== fo.a && p.id !== fo.b);
  const betting = fo.a !== you && fo.b !== you;
  return (
    <section className={`${ui.panel} ${styles.stack}`}>
      <ProveBanner room={room} fo={fo} />
      <VsBar room={room} fo={fo} />
      <CategoryTitle room={room} fo={fo} you={you} small />
      <Ticket room={room} fo={fo} you={you} />
      {betting && !mine && (
        <div className={`${styles.betCard} ${styles.slideUp}`}>
          <h3>
            Will {namer} name {bid}?
          </h3>
          <div className={styles.two}>
            <BusyButton className={`${ui.btn} ${styles.grape}`} type="button" busy={sending && pressed === true} onClick={() => bet(true)}>
              Betcha {namer} does
            </BusyButton>
            <BusyButton
              className={`${ui.btn} ${styles.grape}`}
              type="button"
              busy={sending && pressed === false}
              onClick={() => bet(false)}
            >
              Betcha {namer} doesn't
            </BusyButton>
          </div>
          <p className={styles.small}>
            Right +{BET_POINTS} · wrong −{BET_POINTS}
          </p>
          <BusyButton className={`${ui.btn} ${styles.wide}`} type="button" busy={sending && pressed === null} onClick={() => bet(null)}>
            No bet
          </BusyButton>
        </div>
      )}
      {mine && <YourBet room={room} fo={fo} you={you} />}
      {!betting && (
        <p className={styles.waiting}>
          {watching.map((p) => p.name).join(" and ")} {watching.length > 1 ? "are" : "is"} betting…
        </p>
      )}
      <p className={styles.small}>
        {watching.filter((p) => fo.bets.some((b) => b.playerId === p.id)).length} of {watching.length} in
      </p>
      <Clock deadline={fo.deadline} seconds={BET_SECONDS} color="var(--grape)" />
    </section>
  );
}

export function YourBet({ room, fo, you }: { room: RoomView; fo: Faceoff; you: string }) {
  const mine = fo.bets.find((b) => b.playerId === you);
  if (!mine) return null;
  const namer = nameOf(room, fo.namer);
  return (
    <div className={`${styles.placed} ${styles.pop}`}>
      {mine.makes == null ? (
        "No bet"
      ) : (
        <>
          <span className={styles.chip}>±{BET_POINTS}</span>You bet {namer} {mine.makes ? "makes it" : "doesn't"}
        </>
      )}
    </div>
  );
}
