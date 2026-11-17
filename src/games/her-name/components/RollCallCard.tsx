import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { DailyToday } from "../../../lib/apiTypes";
import { dailyDay, shortDate } from "../../../lib/daily/daily";
import TopPill from "../../../lib/daily/TopPill";
import { DAILY_ROUNDS, ROUND_SECONDS } from "../settings";
import { fetchGame, fetchResults, fetchToday, rollCallName, shareResults } from "../lib/dailyApi";
import { loadTagNames, pickTagNames, saveTagNames } from "../lib/cardNames";
import { loadWomen } from "../women";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../HerName.module.css";

/**
 * The home screen's Daily roll call card: today's 3 rounds, the same for everyone. A stack of blank "Hello, my name
 * is" tags (the topics a mystery) until you play; then the tags are filled in with three of the women you named, with
 * your points, Top % and a countdown to tomorrow's. Links to the past roll calls.
 */
export default function RollCallCard() {
  const [today, setToday] = useState<DailyToday | null>(null);
  const [failed, setFailed] = useState(false);
  const [shared, setShared] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  // Once you've played: three of the women you named, for the tags (remembered from the roll call, if played here).
  const [names, setNames] = useState<string[] | null>(() => loadTagNames(dailyDay()));

  useEffect(() => {
    let cancelled = false;
    fetchToday().then(
      (t) => !cancelled && setToday(t),
      () => !cancelled && setFailed(true),
    );
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  // A new day began while the page was open: load the new roll call.
  useEffect(() => {
    if (today && now >= today.nextAt) fetchToday().then(setToday, () => {});
  }, [now, today]);

  const play = today?.play;
  const done = !!play?.finished;
  const notDone = !!today && !done;
  // Played, but on another device (so no names here yet): look them up once, then remember them.
  const lookUp = done && !names ? today?.day : undefined;
  const gameId = play?.gameId;
  useEffect(() => {
    if (!lookUp) return;
    let cancelled = false;
    const id = gameId ? Promise.resolve(gameId) : fetchResults(lookUp).then((r) => (r.status === "finished" ? r.gameId : null));
    id.then((g) => (g ? Promise.all([fetchGame(g), loadWomen()]) : null))
      .then((loaded) => {
        if (cancelled || !loaded) return;
        const [game, women] = loaded;
        const picked = pickTagNames(
          women,
          game.rounds.flatMap((r) => r.named),
        );
        setNames(picked);
        saveTagNames(lookUp, picked);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [lookUp, gameId]);
  // Not played here after all (another account, say): forget the remembered names.
  useEffect(() => {
    if (notDone) saveTagNames(dailyDay(), null);
  }, [notDone]);

  const share = async () => {
    if (!today) return;
    const result = await shareResults(today.day);
    setShared(result === "copied" ? "Copied!" : result === "failed" ? "Couldn't share" : null);
    setTimeout(() => setShared(null), 2000);
  };

  return (
    <section className={`${ui.panel} ${styles.rollCallCard}`} aria-busy={!today && !failed}>
      {failed ? (
        <>
          <h2 className={styles.cardTitle}>Daily roll call</h2>
          <p className={ui.error}>Couldn't load today's roll call. Try again in a moment.</p>
        </>
      ) : (
        <>
          {notDone && <span className={styles.topicsChip}>Topics: ?</span>}
          <div className={styles.rollCallHead}>
            <NameTags names={done || !today ? names : null} />
            <div>
              <span className={styles.kicker}>
                {!today ? " " : done ? `${rollCallName(today.number)} · Done` : `${shortDate(today.day)}${play ? " · In progress" : ""}`}
              </span>
              {done && play?.total != null ? (
                <div className={styles.rollCallScore}>
                  {play.total} <small>points</small> {play.top != null && <TopPill top={play.top} />}
                </div>
              ) : (
                <h2 className={styles.cardTitle}>{today ? rollCallName(today.number) : "Daily roll call"}</h2>
              )}
              <span className={ui.muted}>
                {done && today
                  ? `Next roll call in ${countdown(today.nextAt - now)}`
                  : `${DAILY_ROUNDS} rounds, ${ROUND_SECONDS / 60} min each`}
              </span>
            </div>
          </div>
          <div className={styles.actions}>
            {!today ? (
              <button className={`${ui.btn} ${ui.primary}`} type="button" disabled>
                Loading…
              </button>
            ) : done ? (
              <>
                <Link className={`${ui.btn} ${ui.primary}`} to={`/her-name/daily/${today.day}`}>
                  See results
                </Link>
                <button className={ui.btn} type="button" onClick={share}>
                  {shared ?? "Share"}
                </button>
              </>
            ) : (
              <Link className={`${ui.btn} ${ui.primary}`} to={`/her-name/daily/${today.day}`}>
                {play ? "Keep playing" : "Play"}
              </Link>
            )}
          </div>
        </>
      )}
      <div className={styles.foot}>
        <span className={ui.muted}>
          {today && today.streak > 0 && `🔥 ${today.streak}-day streak · `}
          {today ? `${today.players.toLocaleString()} played` : ""}
        </span>
        <Link className={styles.textLink} to="/her-name/past-roll-calls">
          Past roll calls →
        </Link>
      </div>
    </section>
  );
}

/** A little stack of "Hello, my name is" tags: blank until you've played, then with three of the women you named. */
function NameTags({ names }: { names: string[] | null }) {
  return (
    <div className={styles.nameTags} aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className={`${styles.nameTag} ${styles[`nameTag${i}`]}`}>
          {names?.[2 - i] ? <b>{names[2 - i]}</b> : <i />}
        </div>
      ))}
    </div>
  );
}

/** "8h 12m", or "12m" under an hour. */
function countdown(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  const h = Math.floor(minutes / 60);
  return h ? `${h}h ${minutes % 60}m` : `${minutes}m`;
}
