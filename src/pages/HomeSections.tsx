// The top of Yak Pack's home page: Today's puzzles (every game's daily) and Play with friends (rooms, and the TV).
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import type { DailyOverview } from "../lib/apiTypes";
import { fetchDailyOverview } from "../lib/daily/api";
import { dailyDay } from "../lib/daily/daily";
import { FROM_HOME } from "../lib/daily/useBackToDaily";
import { ensureSession } from "../lib/session";
import { loadName, saveName } from "../lib/rooms/tickets";
import { CODE_PATTERN, cleanName } from "../games/ballpark/protocol";
import styles from "./YakPack.module.css";

/** The games with a daily, in Yak Pack's order. */
export const DAILY_GAMES = [
  { slug: "slice", name: "Slice" },
  { slug: "ballpark", name: "Ballpark" },
  { slug: "dibs", name: "Dibs" },
  { slug: "offside", name: "Offside" },
  { slug: "her-name", name: "Her name" },
] as const;

type Status = DailyOverview["games"][number]["status"];

const STATUS_LABEL: Record<Status, string> = { not_played: "Play", started: "Continue", finished: "Done ✓" };

/** Every game's daily for today: tap one to play it (or see how you did). Back from it comes here. */
export function TodaysPuzzles() {
  const [overview, setOverview] = useState<DailyOverview | null>(null);

  useEffect(() => {
    fetchDailyOverview().then(setOverview, () => {});
  }, []);

  // Until the server answers, every tile is there (today's day is known here), just without its status.
  const day = overview?.day ?? dailyDay();
  const status = (slug: string) => overview?.games.find((g) => g.game === slug)?.status;
  const streak = overview?.streak ?? 0;

  return (
    <section className={styles.today} aria-labelledby="today-title">
      <div className={styles.todayHead}>
        <h2 id="today-title">Today's puzzles</h2>
        {streak > 0 && (
          <span className={styles.streak} title="Days in a row you've played a daily">
            🔥 {streak} {streak === 1 ? "day" : "days"}
          </span>
        )}
      </div>
      <p className={styles.todaySub}>Five quick games. New every day, same for everyone.</p>
      <ul className={styles.todayGrid}>
        {DAILY_GAMES.map(({ slug, name }) => {
          const s = status(slug);
          return (
            <li key={slug}>
              <Link
                className={`${styles.todayTile} ${s === "finished" ? styles.done : ""}`}
                to={`/${slug}/daily/${day}`}
                state={FROM_HOME}
                aria-label={s ? `${name}: ${STATUS_LABEL[s].replace(" ✓", "")}` : name}
              >
                <img src={`/icons/${slug}.svg`} alt="" />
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
 * Host or join a room, and the TV. A new room starts as Slice; the host picks the game in its lobby (the Game bar,
 * src/lib/rooms/GameSwitch.tsx). Creating one asks for your name first if this browser doesn't know it yet.
 */
export function PlayWithFriends() {
  const navigate = useNavigate();
  const [name, setName] = useState(loadName);
  const [askName, setAskName] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const create = async (e?: FormEvent) => {
    e?.preventDefault();
    const n = cleanName(name);
    if (!n) {
      setAskName(true);
      if (askName) setCreateError("Enter a name so other players know who you are.");
      return;
    }
    saveName(n);
    setCreating(true);
    setCreateError(null);
    try {
      await ensureSession();
      const res = await fetch("/api/slice/rooms", { method: "POST", credentials: "same-origin" });
      if (res.status === 429) throw new Error("You've created several rooms in the last minute. Wait a moment and try again.");
      if (!res.ok) throw new Error("Couldn't create a room right now. Try again in a moment.");
      const { code: newCode } = (await res.json()) as { code: string };
      void navigate(`/slice?room=${newCode}`);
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
      void navigate(`/${game}?room=${c}`);
    } catch {
      setError("Couldn't check that code. Try again.");
    } finally {
      setJoining(false);
    }
  };

  return (
    <section className={styles.friends} aria-labelledby="friends-title">
      <h2 id="friends-title" className={styles.sectionLabel}>
        Play with friends
      </h2>
      <div className={styles.friendsCards}>
        <form className={styles.friendsCard} onSubmit={create} aria-labelledby="host-title">
          <h3 id="host-title">Host a game</h3>
          <p>Start a room, then pick the game together.</p>
          {askName && (
            <>
              <label className={styles.fieldLabel} htmlFor="home-name">
                Your name
              </label>
              <input
                id="home-name"
                className={styles.nameInput}
                maxLength={20}
                autoComplete="nickname"
                placeholder="e.g. Alex"
                autoFocus
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setCreateError(null);
                }}
              />
            </>
          )}
          <button className={styles.createRoom} type="submit" disabled={creating}>
            {creating ? "Creating…" : "Create a room"}
          </button>
          {createError && (
            <p className={styles.joinError} role="alert">
              {createError}
            </p>
          )}
        </form>
        <form className={`${styles.friendsCard} ${styles.joinCode}`} onSubmit={join} aria-labelledby="join-title">
          <h3 id="join-title">
            <label htmlFor="home-room-code">Join a game</label>
          </h3>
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
      </div>
      {/* Rooms can be shown on a TV: open /tv in the TV's browser, and everyone joins on their phone. The page can
          be open on the TV already, so a link there too (not on a phone: a phone isn't the TV). */}
      <div className={`${styles.friendsCard} ${styles.tvLine}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="7" width="18" height="13" rx="2" />
          <path d="M16 3l-4 4-4-4" />
        </svg>
        <p>
          On a TV? Open <span className={styles.tvAddress}>{location.host}/tv</span> in its browser. Everyone joins by phone.
        </p>
        <Link className={styles.tvHere} to="/tv" data-arrow-start>
          Open it here →
        </Link>
      </div>
    </section>
  );
}
