import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { DailyToday } from "../../../lib/apiTypes";
import { playedLine } from "../../../lib/daily/daily";
import TopPill from "../../../lib/daily/TopPill";
import type { Suit, TierIndex } from "../settings";
import { fetchGame, fetchResults, fetchToday, handName, shareResults, tierFromPoints } from "../lib/dailyApi";
import PlayingCard from "./PlayingCard";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Wildcard.module.css";

/** One card of your hand, face up: its tier (null: no answer), and the animal and its suit once the game's loaded. */
export interface HeldCard {
  tier: TierIndex | null;
  name?: string | null;
  suit?: Suit | null;
}

/**
 * Five cards held in a fan: face down (no `cards`), or your hand face up, each the real card with its points and suit
 * in the corner, where the next card doesn't cover it (a round with no answer: a blank card with 0).
 */
export function HeldHand({ cards }: { cards?: HeldCard[] | null }) {
  return (
    <div className={styles.held} aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => {
        if (!cards) return <i key={i} />;
        const c = cards[i];
        return c?.tier != null ? (
          <i key={i} className={styles.up}>
            <PlayingCard className={styles.heldCard} tier={c.tier} name={c.name ?? ""} foot="" suit={c.suit} />
          </i>
        ) : (
          <i key={i} className={`${styles.up} ${styles.blank}`}>
            <b>0</b>
          </i>
        );
      })}
    </div>
  );
}

/**
 * The home screen's Daily hand card: today's 5 rounds, the same for everyone. Before you play, the hand face down and
 * Play; once played, your hand face up, your points, Top %, See results and Share.
 */
export default function DailyCard() {
  const [today, setToday] = useState<DailyToday | null>(null);
  const [failed, setFailed] = useState(false);
  const [shared, setShared] = useState<string | null>(null);
  const [scores, setScores] = useState<number[] | null>(null);
  const [rounds, setRounds] = useState<{ name: string | null; suit?: Suit }[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchToday().then(
      (t) => !cancelled && setToday(t),
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const done = !!today?.play?.finished;
  const doneDay = done ? today?.day : undefined;
  useEffect(() => {
    if (!doneDay) return;
    let cancelled = false;
    fetchResults(doneDay).then(
      (r) => {
        if (cancelled || r.status !== "finished") return;
        setScores(r.items.map((c) => c.score));
        // The animals and their suits, from the saved game.
        if (r.gameId)
          fetchGame(r.gameId).then(
            (g) => !cancelled && setRounds(r.items.map((item, i) => g.rounds.find((x) => x.category === item.id) ?? g.rounds[i])),
            () => {},
          );
      },
      () => {},
    );
    return () => {
      cancelled = true;
    };
  }, [doneDay]);

  const share = async () => {
    if (!today) return;
    const result = await shareResults(today.day);
    setShared(result === "copied" ? "Copied!" : result === "failed" ? "Couldn't share" : null);
    setTimeout(() => setShared(null), 2000);
  };

  if (failed)
    return (
      <section className={ui.panel}>
        <p className={ui.error}>Couldn't load today's hand. Try again in a moment.</p>
      </section>
    );
  const play = today?.play;
  const cards: HeldCard[] | null =
    done && scores
      ? scores.map((s, i) => ({ tier: tierFromPoints(s) as TierIndex | null, name: rounds?.[i]?.name, suit: rounds?.[i]?.suit }))
      : null;
  return (
    <section className={`${ui.panel} ${styles.daily}`} aria-busy={!today}>
      <div className={styles.dailyHand}>
        <HeldHand cards={cards} />
      </div>
      <div className={styles.dailyHead}>
        <h2>{today ? handName(today.number) : "Daily hand"}</h2>
        {done && play?.total != null && (
          <>
            <div className={styles.dailyScore}>
              {play.total}
              <span>points</span>
            </div>
            {play.top != null && <TopPill top={play.top} />}
          </>
        )}
      </div>
      <div className={styles.dailyAct}>
        {!today ? (
          <button className={`${ui.btn} ${ui.primary}`} type="button" disabled>
            Loading…
          </button>
        ) : done ? (
          <div className={styles.row2}>
            <Link className={`${ui.btn} ${ui.primary}`} to={`/wildcard/daily/${today.day}`}>
              See results
            </Link>
            <button className={ui.btn} type="button" onClick={share}>
              {shared ?? "Share"}
            </button>
          </div>
        ) : (
          <Link className={`${ui.btn} ${ui.primary}`} to={`/wildcard/daily/${today.day}`}>
            {play ? "Keep playing" : "Play"}
          </Link>
        )}
        {/* Past hands on its own is centered under Play. */}
        <div className={`${styles.cardFoot} ${today?.players ? "" : styles.solo}`}>
          {today && today.players > 0 && <span>{playedLine(today)}</span>}
          <Link className={styles.textLink} to="/wildcard/past-hands">
            Past hands
          </Link>
        </div>
      </div>
    </section>
  );
}
