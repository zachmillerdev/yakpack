import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { DailyToday, DibsGameResult } from "../../../lib/apiTypes";
import { shortDate } from "../../../lib/daily/daily";
import TopPill from "../../../lib/daily/TopPill";
import { DAILY_SECONDS } from "../settings";
import { findPath } from "../solver";
import { getTheme } from "../themes";
import { dailyName, fetchGame, fetchResults, fetchToday, shareResults } from "../lib/api";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Dibs.module.css";

/**
 * The home screen's Daily card: today's grid, face down (and its theme a mystery) until you play it. Once you're done,
 * it's face up with the hidden word traced, and shows your points, Top % and the theme.
 */
export default function DailyCard() {
  const [today, setToday] = useState<DailyToday | null>(null);
  const [failed, setFailed] = useState(false);
  const [shared, setShared] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  // Once you've played: today's game, for the face-up grid, the theme and your word count.
  const [game, setGame] = useState<DibsGameResult | null>(null);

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

  // A new day began while the page was open: load the new grid.
  useEffect(() => {
    if (today && now >= today.nextAt) fetchToday().then(setToday, () => {});
  }, [now, today]);

  const play = today?.play;
  const done = !!play?.finished;
  const doneDay = done ? today?.day : undefined;
  useEffect(() => {
    if (!doneDay) return;
    let cancelled = false;
    fetchResults(doneDay)
      .then((r) => (r.status === "finished" && r.gameId ? fetchGame(r.gameId) : null))
      .then((g) => !cancelled && g && setGame(g))
      .catch(() => {});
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
  const theme = game ? getTheme(game.theme) : undefined;

  return (
    <section className={`${ui.panel} ${styles.dailyCard}`} aria-busy={!today && !failed}>
      {failed ? (
        <>
          <h2 className={styles.cardTitle}>Daily</h2>
          <p className={ui.error}>Couldn't load today's grid. Try again in a moment.</p>
        </>
      ) : (
        <>
          <span className={styles.themeChip}>{done && game ? `${theme?.emoji ?? ""} ${theme?.title ?? game.theme}` : "Theme: ?"}</span>
          <div className={styles.dailyHead}>
            <CardGrid game={done ? game : null} />
            <div>
              <span className={styles.kicker}>
                {!today ? " " : done ? `${dailyName(today.number)} · Done` : `${shortDate(today.day)}${play ? " · In progress" : ""}`}
              </span>
              {done && play?.total != null ? (
                <div className={styles.dailyScore}>
                  {play.total} {play.top != null && <TopPill top={play.top} />}
                </div>
              ) : (
                <h2 className={styles.cardTitle}>{today ? dailyName(today.number) : "Daily"}</h2>
              )}
              <span className={ui.muted}>
                {done && today
                  ? `${game ? `${game.words.length} ${game.words.length === 1 ? "word" : "words"} · ` : ""}next in ${countdown(today.nextAt - now)}`
                  : play
                    ? "The clock's still running."
                    : `${DAILY_SECONDS / 60} minutes. Ready?`}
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
                <Link className={`${ui.btn} ${ui.primary}`} to={`/dibs/daily/${today.day}`}>
                  See results
                </Link>
                <button className={ui.btn} type="button" onClick={share}>
                  {shared ?? "Share"}
                </button>
              </>
            ) : (
              <Link className={`${ui.btn} ${ui.primary}`} to={`/dibs/daily/${today.day}`}>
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
        <Link className={styles.textLink} to="/dibs/past-dailies">
          Past dailies →
        </Link>
      </div>
    </section>
  );
}

/** Today's grid as a little card: face down until you've played, then face up with the hidden word traced. */
function CardGrid({ game }: { game: DibsGameResult | null }) {
  if (!game) {
    return (
      <div className={styles.faceDown} aria-hidden="true">
        {Array.from({ length: 25 }, (_, i) => (
          <span key={i} />
        ))}
      </div>
    );
  }
  const path = findPath(game.letters, game.hidden) ?? [];
  return (
    <div className={`${styles.faceDown} ${styles.faceUp}`} style={{ gridTemplateColumns: `repeat(${game.size}, 1fr)` }} aria-hidden="true">
      {[...game.letters].map((ch, i) => (
        <span key={i} className={path.includes(i) ? styles.traced : ""}>
          {ch}
        </span>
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
