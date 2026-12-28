// The top of Yak Pack's home page: Today's puzzles (every game's daily) and Play with friends (rooms, and the TV).
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { DAILY_GAMES } from "../games/list";
import type { DailyOverview } from "../lib/apiTypes";
import { fetchDailyOverview } from "../lib/daily/api";
import { dailyDay } from "../lib/daily/daily";
import { pageData, usedPageData } from "../lib/pageData";
import { FROM_HOME } from "../lib/daily/useBackToDaily";
import { ensureSession } from "../lib/session";
import { CODE_PATTERN } from "../lib/rooms/protocol";
import styles from "./YakPack.module.css";

type Status = DailyOverview["games"][number]["status"];

const STATUS_LABEL: Record<Status, string> = { not_played: "Play", started: "Continue", finished: "Done ✓" };

/** Every game's daily for today: tap one to play it (or see how you did). Back from it comes here. */
export function TodaysPuzzles() {
  // When the site opens on this page, the server's already put them in it (src/lib/pageData.ts).
  const [initial] = useState(() => pageData<DailyOverview>());
  const [overview, setOverview] = useState(initial);

  useEffect(() => {
    usedPageData();
    if (initial?.day !== dailyDay()) fetchDailyOverview().then(setOverview, () => {});
  }, [initial]);

  // Until the server answers, every tile is there (today's day is known here), just without its status.
  const day = overview?.day ?? dailyDay();
  const status = (slug: string) => overview?.games.find((g) => g.game === slug)?.status;
  const streak = overview?.streak ?? 0;
  // The row scrolls sideways once the tiles don't all fit: the arrows show then, each side's only while there's more.
  const grid = useRef<HTMLUListElement>(null);
  const [more, setMore] = useState({ left: false, right: false });
  const measure = useCallback(() => {
    const el = grid.current;
    if (!el) return;
    const left = el.scrollLeft > 2;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setMore((m) => (m.left === left && m.right === right ? m : { left, right }));
  }, []);
  useEffect(() => {
    measure();
    const el = grid.current;
    if (!el) return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure]);
  const scrollBy = (direction: number) => {
    const el = grid.current;
    if (el) el.scrollBy({ left: direction * el.clientWidth * 0.8 });
  };
  const done = overview?.games.filter((g) => g.status === "finished").length ?? 0;

  return (
    <section className={styles.today} aria-labelledby="today-title">
      <div className={styles.todayHead}>
        <h2 id="today-title">Today's puzzles</h2>
        <div className={styles.todayHeadEnd}>
          {streak > 0 && (
            <span className={styles.streak} title="Days in a row you've played a daily">
              🔥 {streak} {streak === 1 ? "day" : "days"}
            </span>
          )}
          {(more.left || more.right) && (
            <div className={styles.arrows}>
              <button type="button" aria-label="Earlier puzzles" disabled={!more.left} onClick={() => scrollBy(-1)}>
                ‹
              </button>
              <button type="button" aria-label="More puzzles" disabled={!more.right} onClick={() => scrollBy(1)}>
                ›
              </button>
            </div>
          )}
        </div>
      </div>
      <p className={styles.todaySub}>New every day, same for everyone.</p>
      {/* Phones only: how many are done, over a row of icons you swipe through. */}
      <div className={styles.todayProgress} aria-hidden="true">
        <span>
          <i style={{ width: `${(done / DAILY_GAMES.length) * 100}%` }} />
        </span>
        {`${done} of ${DAILY_GAMES.length} done`}
      </div>
      <ul
        ref={grid}
        onScroll={measure}
        className={`${styles.todayGrid} ${more.left ? styles.moreLeft : ""} ${more.right ? styles.moreRight : ""}`}
      >
        {DAILY_GAMES.map(({ slug, name }) => {
          const s = status(slug);
          return (
            <li key={slug} className={s ? styles[s] : undefined}>
              <Link
                className={styles.todayTile}
                to={`/${slug}/daily/${day}`}
                state={FROM_HOME}
                aria-label={s ? `${name}: ${STATUS_LABEL[s].replace(" ✓", "")}` : name}
              >
                <span className={styles.todayIcon}>
                  <img src={`/icons/${slug}.svg`} alt="" />
                </span>
                <span className={styles.todayName}>{name}</span>
                <small>{s ? STATUS_LABEL[s] : " "}</small>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * Host or join a room, and the TV, in one card beside Today's puzzles. A new room starts as Slice; the host picks the game in its lobby (the Game bar,
 * src/lib/rooms/GameSwitch.tsx). No name needed: without one, the room gives you one to change in the lobby.
 */
export function PlayWithFriends() {
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  // Back before the room's page has loaded: this page never went away, so it's ready to make another.
  useEffect(() => {
    const onBack = () => setCreating(false);
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);

  const create = async (e?: FormEvent) => {
    e?.preventDefault();
    setCreating(true);
    setCreateError(null);
    try {
      await ensureSession();
      const res = await fetch("/api/slice/rooms", { method: "POST", credentials: "same-origin" });
      if (res.status === 429) throw new Error("You've created several rooms in the last minute. Wait a moment and try again.");
      if (!res.ok) throw new Error("Couldn't create a room right now. Try again in a moment.");
      const { code: newCode } = (await res.json()) as { code: string };
      void navigate(`/slice?room=${newCode}`, { state: FROM_HOME });
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Couldn't create a room right now.");
      setCreating(false);
    }
  };

  const join = async (e: FormEvent) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (!CODE_PATTERN.test(c)) {
      setError("Room codes are 4 letters.");
      return;
    }
    setJoining(true);
    try {
      await ensureSession();
      const res = await fetch(`/api/rooms/${c}`, { credentials: "same-origin" });
      if (res.status === 404) {
        setError("No room with that code.");
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      const { game } = (await res.json()) as { game: string };
      void navigate(`/${game}?room=${c}`, { state: FROM_HOME });
    } catch {
      setError("Couldn't check that code. Try again.");
    } finally {
      setJoining(false);
    }
  };

  return (
    <section className={styles.friends} aria-labelledby="friends-title">
      <h2 id="friends-title">Play with friends</h2>
      <form className={styles.hostRow} onSubmit={create} aria-label="Host a game">
        <p>Start a room, then pick the game together.</p>
        <button className={styles.createRoom} type="submit" disabled={creating}>
          {creating ? "Creating…" : "Create a room"}
        </button>
        {createError && (
          <p className={styles.joinError} role="alert">
            {createError}
          </p>
        )}
      </form>
      <form className={styles.joinRow} onSubmit={join} aria-label="Join a game">
        <label htmlFor="home-room-code">Got a code?</label>
        <div>
          <input
            id="home-room-code"
            maxLength={4}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="ABCD"
            value={code}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase());
              setError(null);
            }}
          />
          <button type="submit" disabled={joining}>
            Join
          </button>
        </div>
        {error && (
          <p className={styles.joinError} role="alert">
            {error}
          </p>
        )}
      </form>
      {/* Rooms can be shown on a TV: open /tv in the TV's browser, and everyone joins on their phone. The page can
          be open on the TV already, so a link there too (not on a phone: a phone isn't the TV). */}
      <div className={styles.tvLine}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="7" width="18" height="13" rx="2" />
          <path d="M16 3l-4 4-4-4" />
        </svg>
        <p>
          On a TV? Open <span className={styles.tvAddress}>{location.host}/tv</span>
        </p>
        <Link className={styles.tvHere} to="/tv" data-arrow-start>
          Open it here →
        </Link>
      </div>
    </section>
  );
}
