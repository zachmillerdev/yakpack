import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { DailyToday, DibsGameResult } from "../../../lib/apiTypes";
import { dailyDay, shortDate } from "../../../lib/daily/daily";
import TopPill from "../../../lib/daily/TopPill";
import { DAILY_SECONDS } from "../settings";
import { findPath } from "../solver";
import { getTheme } from "../themes";
import { dailyName, fetchGame, fetchResults, fetchToday, shareResults } from "../lib/api";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Dibs.module.css";

/** What the face-up card shows, kept in this browser so a return visit shows it straight away. */
interface FaceUp {
  day: string;
  letters: string;
  size: number;
  hidden: string;
  theme: string;
  words: number;
}
const FACE_UP_KEY = "dibs:card";
function loadFaceUp(): FaceUp | null {
  try {
    const saved = JSON.parse(localStorage.getItem(FACE_UP_KEY) ?? "null") as FaceUp | null;
    return saved?.day === dailyDay() ? saved : null;
  } catch {
    return null;
  }
}
function saveFaceUp(faceUp: FaceUp | null): void {
  try {
    if (faceUp) localStorage.setItem(FACE_UP_KEY, JSON.stringify(faceUp));
    else localStorage.removeItem(FACE_UP_KEY);
  } catch {
    // Blocked storage: the grid just turns over once the game has loaded.
  }
}

/**
 * The home screen's Daily card: today's grid, face down (and its theme a mystery) until you play it. Once you're done,
 * it's face up with the hidden word traced, and shows your points, Top % and the theme. While it loads it shows a
 * plain grid, so it never shows face down and then turns over.
 */
export default function DailyCard() {
  const [today, setToday] = useState<DailyToday | null>(null);
  const [failed, setFailed] = useState(false);
  const [shared, setShared] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  // Once you've played: today's grid face up, its theme and your word count (remembered from last time, if any).
  const [faceUp, setFaceUp] = useState<FaceUp | null>(loadFaceUp);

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
  const gameId = play?.gameId;
  useEffect(() => {
    if (!doneDay) return;
    let cancelled = false;
    const id = gameId ? Promise.resolve(gameId) : fetchResults(doneDay).then((r) => (r.status === "finished" ? r.gameId : null));
    id.then((g) => (g ? fetchGame(g) : null))
      .then((g: DibsGameResult | null) => {
        if (cancelled || !g) return;
        const next = { day: doneDay, letters: g.letters, size: g.size, hidden: g.hidden, theme: g.theme, words: g.words.length };
        setFaceUp(next);
        saveFaceUp(next);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [doneDay, gameId]);
  // Not finished here after all (another account, say): forget the remembered card.
  const notDone = !!today && !done;
  useEffect(() => {
    if (notDone) saveFaceUp(null);
  }, [notDone]);
  const shownUp = faceUp && (!today || done) ? faceUp : null;

  const share = async () => {
    if (!today) return;
    const result = await shareResults(today.day);
    setShared(result === "copied" ? "Copied!" : result === "failed" ? "Couldn't share" : null);
    setTimeout(() => setShared(null), 2000);
  };
  const theme = shownUp ? getTheme(shownUp.theme) : undefined;

  return (
    <section className={`${ui.panel} ${styles.dailyCard}`} aria-busy={!today && !failed}>
      {failed ? (
        <>
          <h2 className={styles.cardTitle}>Daily</h2>
          <p className={ui.error}>Couldn't load today's grid. Try again in a moment.</p>
        </>
      ) : (
        <>
          <span className={`${styles.themeChip} ${!shownUp && !notDone ? styles.invisible : ""}`}>
            {shownUp ? `${theme?.emoji ?? ""} ${theme?.title ?? shownUp.theme}` : "Theme: ?"}
          </span>
          <div className={styles.dailyHead}>
            <CardGrid faceUp={shownUp} blank={!shownUp && !notDone} />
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
                  ? `${shownUp ? `${shownUp.words} ${shownUp.words === 1 ? "word" : "words"} · ` : ""}next in ${countdown(today.nextAt - now)}`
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

/**
 * Today's grid as a little card: face down until you've played, then face up with the hidden word traced. `blank`
 * while it isn't known yet which (loading), so it never shows one and then turns over.
 */
function CardGrid({ faceUp, blank }: { faceUp: FaceUp | null; blank: boolean }) {
  if (!faceUp) {
    return (
      <div className={`${styles.faceDown} ${blank ? styles.blank : ""}`} aria-hidden="true">
        {Array.from({ length: 25 }, (_, i) => (
          <span key={i} />
        ))}
      </div>
    );
  }
  const path = findPath(faceUp.letters, faceUp.hidden) ?? [];
  return (
    <div
      className={`${styles.faceDown} ${styles.faceUp}`}
      style={{ gridTemplateColumns: `repeat(${faceUp.size}, 1fr)` }}
      aria-hidden="true"
    >
      {[...faceUp.letters].map((ch, i) => (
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
