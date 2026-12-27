// A round's reveal in a Wildcard room: the cards flip, then the standings.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { RoomView } from "../protocol";
import { tierOfPoints } from "../settings";
import { FAST, revealMs, useReveal } from "../lib/reveal";
import { TvIcon } from "../../../lib/rooms/tv/TvCard";
import PlayingCard from "./PlayingCard";
import ui from "../../../lib/ui/ui.module.css";
import r from "./Room.module.css";
import type { Rejected } from "../../../lib/disputes";
import Disputes from "../../../lib/ui/Disputes";
import { focusOnLoad } from "../../../lib/focusOnLoad";
import { Standings } from "./Standings";
import { RoundHead, Seat, type Send, seats, stillMotion } from "./roomParts";

/** How long the host waits past the TV's reveal for it to say it's done, before the standings come on anyway. */
const TV_LATE_MS = 5_000;

/** With a TV: false until the TV has finished its reveal (or should have, a while ago: it's gone, say). */
function useTvDone(room: RoomView): boolean {
  const tv = room.screens > 0;
  const [late, setLate] = useState(false);
  const [ms] = useState(() => revealMs(room.answers));
  useEffect(() => {
    if (!tv) return;
    const id = setTimeout(() => setLate(true), ms + TV_LATE_MS);
    return () => clearTimeout(id);
  }, [tv, ms]);
  return !tv || room.revealDone || room.revealSkipped || late;
}

export function Reveal({
  room,
  you,
  isHost,
  send,
  rejected,
}: {
  room: RoomView;
  you: string;
  isHost: boolean;
  send: Send;
  /** Your guesses this round that didn't count. */
  rejected: Rejected[];
}) {
  const tv = room.screens > 0;
  const tvDone = useTvDone(room);
  // Without a TV, each phone plays the reveal (and its sounds); with one, phones wait for it.
  const reveal = useReveal(room, !tv);
  // Without a TV, the cards stay up until you go on to the standings.
  const [toStandings, setToStandings] = useState(false);
  const done = tv ? tvDone : toStandings;
  const host = room.players.find((p) => p.isHost);
  const last = room.index + 1 >= room.count;
  // Playing alone, there's nobody to stand against: straight on to the next round.
  const solo = room.players.length === 1;

  if (!done)
    return (
      <>
        <RoundHead room={room} />
        {tv ? (
          <p className={r.watchTv}>
            <TvIcon />
            Watch the TV
          </p>
        ) : (
          <>
            <CardTable room={room} you={you} flipped={reveal.flipped} latest={reveal.latest} />
            {reveal.allFlipped &&
              (solo && isHost ? (
                <button
                  className={`${ui.btn} ${ui.primary} ${r.wide}`}
                  type="button"
                  onClick={() => send({ type: "next" })}
                  autoFocus={focusOnLoad()}
                >
                  {last ? "See the winner" : "Next round"}
                </button>
              ) : (
                <button
                  className={`${ui.btn} ${ui.primary} ${r.wide}`}
                  type="button"
                  onClick={() => setToStandings(true)}
                  autoFocus={focusOnLoad()}
                >
                  See standings
                </button>
              ))}
            {reveal.allFlipped && solo && <Disputes className={r.disputes} game="wildcard" rejected={rejected} />}
          </>
        )}
      </>
    );

  return (
    <>
      <RoundHead room={room} />
      <Standings room={room} you={you} title="Standings" answers />
      {isHost ? (
        <button
          className={`${ui.btn} ${ui.primary} ${r.wide}`}
          type="button"
          onClick={() => send({ type: "next" })}
          autoFocus={focusOnLoad()}
        >
          {last ? "See the winner" : "Next round"}
        </button>
      ) : (
        <p className={r.waiting}>Waiting for {host?.name ?? "the host"} to go on…</p>
      )}
      <Disputes className={r.disputes} game="wildcard" rejected={rejected} />
    </>
  );
}

/** The round's cards, face down until each flips, with each player's score under theirs. */
export function CardTable({
  room,
  you,
  flipped,
  latest,
  big = false,
}: {
  room: RoomView;
  you: string;
  flipped: Set<string>;
  latest: string[];
  big?: boolean;
}) {
  const answers = new Map(room.answers.map((a) => [a.playerId, a]));
  const order = big ? room.players : seats(room, you);
  return (
    <div className={`${r.table} ${big ? r.tvTable : ""}`}>
      {order.map((p) => {
        const a = answers.get(p.id);
        const shown = flipped.has(p.id);
        const tier = a ? tierOfPoints(a.points) : null;
        const gained = a?.points ?? 0;
        const score = shown ? p.score : p.score - gained;
        // The card just flipped: its points fly down into the score under it.
        const flying = shown && gained > 0 && tier != null && latest.includes(p.id);
        return (
          <Seat
            key={p.id}
            player={p}
            you={you}
            named={big || room.players.length > 1}
            score={flying ? <FlyScore from={p.score - gained} to={p.score} tier={tier} fast={room.revealFast} /> : score}
          >
            <div className={`${r.flip} ${shown ? r.flipped : ""} ${shown && tier === 4 ? r.glow : ""}`}>
              {!shown ? (
                <PlayingCard state="faceDown" foot="" />
              ) : a && tier != null && a.name ? (
                <PlayingCard tier={tier} name={a.name} suit={a.suit} />
              ) : (
                <PlayingCard state="empty" name="No answer" foot="" corner="" />
              )}
            </div>
          </Seat>
        );
      })}
    </div>
  );
}

/**
 * A score whose card just flipped: a chip with the card's points (its tier's color; big and gold for a wildcard) drops
 * from the card into the score, which then turns to the new total with a bump.
 */
function FlyScore({ from, to, tier, fast }: { from: number; to: number; tier: number; fast: boolean }) {
  const box = useRef<HTMLSpanElement>(null);
  const [y, setY] = useState<number | null>(null);
  const [landed, setLanded] = useState(stillMotion);
  const wild = tier === 4;
  // From the card's points (near its top) to here, in the seat's own pixels (the seat is the offset parent of both,
  // and the TV's zoom doesn't change these).
  useLayoutEffect(() => {
    const score = box.current;
    const card = score?.closest(`.${r.seat}`)?.firstElementChild as HTMLElement | null | undefined;
    setY(score && card ? card.offsetTop + card.offsetHeight * 0.22 - (score.offsetTop + score.offsetHeight / 2) : 0);
  }, []);
  return (
    <span ref={box} className={`${r.flyScore} ${landed ? (wild ? r.landedWild : r.landed) : ""}`}>
      {landed ? to : from}
      {!landed && y != null && (
        <span
          className={`${r.chip} ${wild ? r.chipWild : ""}`}
          style={{ "--y": `${y}px`, "--speed": fast ? FAST : 1, "--chip": `var(--t${tier})` } as CSSProperties}
          onAnimationEnd={() => setLanded(true)}
          aria-hidden="true"
        >
          +{to - from}
        </span>
      )}
      {landed && wild && <span className={r.ring} aria-hidden="true" />}
    </span>
  );
}
