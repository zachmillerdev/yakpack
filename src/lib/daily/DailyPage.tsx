// The daily pages, shared by Slice and Ballpark: one day's daily (play it, then see your results) and the list of
// every day so far. Each game passes its own page frame, its room and its DailyInfo (see api.ts).
import { useCallback, useEffect, useMemo, useState, type ComponentType, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import type { DailyLeftover, DailyResults } from "../apiTypes";
import { DAY_PATTERN, dailyDay, longDate, playerCount, shortDate, topPercent } from "./daily";
import { dailyApi, dayMax, scaleMax, type DailyInfo } from "./api";
import DailyCurve from "./DailyCurve";
import TopPill from "./TopPill";
import Pager, { PAGE_SIZE } from "../../games/ballpark/components/Pager";
import ui from "../../games/ballpark/components/ui.module.css";
import styles from "./DailyPages.module.css";
import { useFromState, type BackLink } from "./useBackToDaily";
import { introSeen, rememberIntro } from "./intro";
import { ensureLatestVersion } from "../version";
import { focusOnLoad } from "../focusOnLoad";

/** A game's page frame (SliceShell, BallparkShell). `logo: false` leaves out the game's name under the back link, if it can. */
export type Shell = ComponentType<{ children: ReactNode; back?: BackLink; header?: boolean; logo?: boolean }>;

export type Finished = Extract<DailyResults, { status: "finished" }>;

interface PageProps {
  info: DailyInfo;
  Shell: Shell;
  /** The game's room, playing one day's daily: it calls onExit to leave, onFinished once it's over and saved. */
  Room: ComponentType<DailyRoomProps>;
  /**
   * In place of the item-by-item list on the results page (Dibs' one grid: your words and what you missed). It links to
   * the answers itself, so the score card then has only Share, unless the game has its own answers page (answersPath).
   */
  Detail?: ComponentType<{ r: Finished }>;
  /** Under the day's name on the results' score card (Dibs: the grid's theme). */
  Badge?: ComponentType<{ r: Finished }>;
  /** A card under the item-by-item list on the results page (Her name: the Woman of the day). */
  Extra?: ComponentType<{ r: Finished }>;
}

export interface DailyRoomProps {
  day: string;
  onExit: () => void;
  /** Where onExit goes, for a "← …" button: the game's name, or "Yak Pack" when the daily was opened from there. */
  exitLabel: string;
  onFinished: () => void;
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * /games/<game>/daily/:day: one day's daily. If you haven't finished it, you play it (your own one-player room, which
 * waits for you if you leave); once it's done, your results: your score on everyone's curve, and your Top % for
 * each item.
 */
export function DailyPage({ info, Shell, Room, Detail, Badge, Extra }: PageProps) {
  const { day = "" } = useParams();
  const navigate = useNavigate();
  const api = useMemo(() => dailyApi(info), [info]);
  const isToday = day === dailyDay();
  // Back (and Leave) go where you came from: Yak Pack's home page, the past dailies (at the same filter and page), or
  // else the game's page.
  const from = useFromState()?.from;
  const back: BackLink =
    from === "/"
      ? { to: "/", label: "Yak Pack" }
      : from && (from === info.past.path || from.startsWith(`${info.past.path}?`))
        ? { to: from, label: info.past.label }
        : { to: `/${info.slug}`, label: info.gameName };
  const home = back.to;
  const [results, setResults] = useState<DailyResults | null>(null);
  const [failed, setFailed] = useState(false);
  const valid = DAY_PATTERN.test(day);

  const load = useCallback(async () => {
    // Just finished: the save can take a moment to show up, so try a few times.
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const r = await api.fetchResults(day);
        setResults(r);
        if (r.status !== "in_progress" || attempt === 3) return r;
      } catch {
        if (attempt === 3) setFailed(true);
      }
      await new Promise((ok) => setTimeout(ok, 700));
    }
    return null;
  }, [api, day]);

  useEffect(() => {
    if (valid) void api.fetchResults(day).then(setResults, () => setFailed(true));
  }, [api, day, valid]);

  // A page left open since an older deploy reloads first, so it plays with the server's version of the game.
  const [latest, setLatest] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void ensureLatestVersion().then(() => !cancelled && setLatest(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const intro = useFirstIntro(info, api, results);
  const finished = useCallback(() => void load(), [load]);
  const exit = useCallback(() => navigate(home), [navigate, home]);

  if (!valid || results?.status === "not_found" || failed) {
    return (
      <Shell back={back}>
        <section className={ui.panel}>
          <p className={failed ? ui.error : ui.muted}>
            {failed ? `Couldn't load this ${info.noun}. Try again in a moment.` : `There's no ${info.noun} for that day.`}
          </p>
          <Link className={styles.textLink} to={info.past.path}>
            See {info.past.label.toLowerCase()} →
          </Link>
        </section>
      </Shell>
    );
  }

  // The results (and the moment before them) skip the game's name: the results say which game it is.
  if (!results || intro.checking || !latest) {
    return (
      <Shell back={back} logo={false}>
        <section className={ui.panel}>
          <p className={ui.muted}>Loading…</p>
        </section>
      </Shell>
    );
  }

  if (results.status === "finished") {
    return (
      <Shell back={back} logo={false}>
        <DailyResultsView r={results} isToday={isToday} info={info} share={api.shareResults} Detail={Detail} Badge={Badge} Extra={Extra} />
      </Shell>
    );
  }

  if (intro.show && results.status === "not_played") {
    return (
      <Shell back={back} logo={false}>
        <div className={styles.intro}>
          <section className={ui.panel}>
            <span className={styles.kicker}>{info.name(results.number)}</span>
            <h2 className={styles.cardTitle}>How it works</h2>
            <ul>
              {info.intro?.map(([icon, text]) => (
                <li key={text}>
                  <span aria-hidden="true">{icon}</span>
                  {text}
                </li>
              ))}
            </ul>
          </section>
          <button className={`${ui.btn} ${ui.primary}`} type="button" onClick={intro.start} autoFocus={focusOnLoad()}>
            Start
          </button>
        </div>
      </Shell>
    );
  }

  // Not played yet, or not finished: play (or carry on).
  return (
    <Shell header={false}>
      <Room key={day} day={day} onExit={exit} exitLabel={back.label} onFinished={finished} />
    </Shell>
  );
}

/**
 * Whether to show the game's How it works before its daily: only before your first one. This browser remembers once
 * you've tapped Start; for a player from before (or on another device), any daily they've played counts too, so a
 * regular never sees it.
 */
function useFirstIntro(info: DailyInfo, api: ReturnType<typeof dailyApi>, results: DailyResults | null) {
  const wanted = !!info.intro && results?.status === "not_played" && !introSeen(info.slug);
  // Whether you've played one before: the results say (an older server's don't: then the list of past dailies does).
  const said = results?.status === "not_played" ? results.playedBefore : undefined;
  const [listed, setListed] = useState<boolean | null>(null);
  const played = said ?? listed;
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (!wanted || said != null || listed != null) return;
    api.fetchLeftovers().then(
      (days) => setListed(days.some((d) => d.play)),
      () => setListed(false),
    );
  }, [api, wanted, said, listed]);

  useEffect(() => {
    if (wanted && played) rememberIntro(info.slug);
  }, [info.slug, played, wanted]);

  const start = useCallback(() => {
    rememberIntro(info.slug);
    setStarted(true);
  }, [info.slug]);

  return { checking: wanted && played == null && !started, show: wanted && played === false && !started, start };
}

/** A finished daily's score: the day, your total and Top %, and a curve of everyone's scores with you on it. */
function DailyScore({ r, isToday, info, badge }: { r: Finished; isToday: boolean; info: DailyInfo; badge?: ReactNode }) {
  const top = topPercent(r.counts, r.total);
  const players = playerCount(r.counts);
  const max = dayMax(info, r);
  return (
    <div>
      <span className={styles.kicker}>
        {info.name(r.number)} · {longDate(r.day)}
      </span>
      {badge}
      {info.bareScore ? (
        <div className={styles.bareScore}>
          <div className={styles.score}>
            <span className={ui.digits}>{r.total.toLocaleString("en-US")}</span>
          </div>
          <TopPill top={top} big />
        </div>
      ) : (
        <div className={styles.resultsHead}>
          <div className={styles.score}>
            <span className={ui.digits}>{r.total}</span>
            <small>{max == null ? ` ${info.unit?.(r) ?? "points"}` : ` / ${max}`}</small>
          </div>
          <TopPill top={top} big />
        </div>
      )}
      {/* A curve of one score says nothing, so the first player just gets the note. */}
      {top != null && <DailyCurve counts={r.counts} score={r.total} max={scaleMax(max, r.counts)} />}
      <p className={styles.curveNote}>
        {top == null
          ? `You're the first to play this ${info.noun}. Check back later to see how you compare.`
          : `Top ${top}% of ${players.toLocaleString()} players${isToday ? " so far" : ""}.`}
      </p>
    </div>
  );
}

function DailyResultsView({
  r,
  isToday,
  info,
  share: shareResults,
  Detail,
  Badge,
  Extra,
}: {
  r: Finished;
  isToday: boolean;
  info: DailyInfo;
  share: (day: string) => Promise<"shared" | "copied" | "failed">;
  Detail?: ComponentType<{ r: Finished }>;
  Badge?: ComponentType<{ r: Finished }>;
  Extra?: ComponentType<{ r: Finished }>;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const [shared, setShared] = useState<string | null>(null);
  const here = useLocation().pathname;
  const fromState = useFromState();
  const label = (id: string) => {
    const l = info.itemLabel?.(id);
    return l ? <span className={`${styles.catLabel} ${l.className ?? ""}`}>{l.text}</span> : null;
  };
  const share = async () => {
    const result = await shareResults(r.day);
    setShared(result === "copied" ? "Copied!" : result === "failed" ? "Couldn't share" : null);
    setTimeout(() => setShared(null), 2000);
  };

  return (
    <>
      <div className={`${styles.resultsGrid} ${info.evenCards && open == null ? styles.even : ""}`}>
        <section className={`${ui.panel} ${styles.summary}`}>
          <DailyScore r={r} isToday={isToday} info={info} badge={Badge && <Badge r={r} />} />
          <div className={styles.buttons}>
            <button className={`${ui.btn} ${ui.primary}`} type="button" onClick={share}>
              {shared ?? "Share"}
            </button>
            {info.answersPath ? (
              <Link className={`${ui.btn} ${styles.linkBtn}`} to={info.answersPath(r.day)} state={fromState}>
                {info.answersLabel ?? "See answers"}
              </Link>
            ) : Detail ? null : r.gameId ? (
              <Link
                className={`${ui.btn} ${styles.linkBtn}`}
                to={`/${info.slug}/results/${r.gameId}`}
                state={{ daily: here, dailyName: info.name(r.number), ...fromState }}
              >
                {info.answersLabel ?? "See answers"}
              </Link>
            ) : (
              <button className={ui.btn} type="button" disabled>
                {info.answersLabel ?? "See answers"}
              </button>
            )}
          </div>
        </section>

        {Detail ? (
          <Detail r={r} />
        ) : (
          <section className={`${ui.panel} ${info.itemsOnDesktopOnly ? styles.desktopOnly : ""}`}>
            <span className={styles.kicker}>
              {capitalize(info.itemWord)} by {info.itemWord}
            </span>
            <ul className={styles.cats}>
              {r.items.map((c, i) => {
                const itemTop = topPercent(c.counts, c.score);
                const isOpen = open === i;
                const itemMax = scaleMax(info.itemMax, c.counts);
                return (
                  <li key={`${i}-${c.id}`} className={styles.cat}>
                    <button className={styles.catBtn} type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : i)}>
                      <span className={styles.catTitle}>
                        {label(c.id)}
                        {c.title}
                      </span>
                      <span className={styles.catScore}>{c.score}</span>
                      {/* "First to play" is already at the top; no need to repeat it on every item. */}
                      {itemTop != null && <TopPill top={itemTop} />}
                      <span className={styles.meter} aria-hidden="true">
                        <i style={{ width: `${Math.min(100, (100 * c.score) / itemMax)}%` }} />
                      </span>
                    </button>
                    {isOpen && (
                      <div className={styles.catOpen}>
                        {itemTop != null && <DailyCurve counts={c.counts} score={c.score} max={itemMax} height={96} />}
                        <p className={styles.curveNote}>
                          You scored {c.score}
                          {info.itemMax == null ? " points" : ` of ${info.itemMax}`}
                          {itemTop != null ? `: Top ${itemTop}% on this ${info.itemWord}` : ""}.
                        </p>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
      {/* Under both cards, the full width (Her name's Woman of the day). */}
      {Extra && <Extra r={r} />}
      <div className={styles.foot}>
        <Link className={styles.textLink} to={info.past.path}>
          {info.past.label} →
        </Link>
      </div>
    </>
  );
}

type Filter = "all" | "played" | "notPlayed";

/**
 * Every day's daily so far, today's included, newest first. Play the ones you missed (they count toward that day's
 * results, but not your streak), or look back at your results.
 */
export function PastDailies({ info, Shell }: { info: DailyInfo; Shell: Shell }) {
  const api = useMemo(() => dailyApi(info), [info]);
  const [days, setDays] = useState<DailyLeftover[] | null>(null);
  const [failed, setFailed] = useState(false);
  // The filter and page are in the address (?show=played&page=2), so coming back from a day's page lands on the same spot.
  const [params, setParams] = useSearchParams();
  const show = params.get("show");
  const filter: Filter = show === "played" ? "played" : show === "not-played" ? "notPlayed" : "all";
  const setFilter = (f: Filter) => setParams(f === "all" ? {} : { show: f === "played" ? "played" : "not-played" }, { replace: true });
  const query = params.toString();
  const here = `${useLocation().pathname}${query ? `?${query}` : ""}`;

  useEffect(() => {
    api.fetchLeftovers().then(setDays, () => setFailed(true));
  }, [api]);

  const shown = days?.filter((d) => filter === "all" || (filter === "notPlayed") === !d.play?.finished) ?? [];
  const today = dailyDay();
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const page = Math.min(Math.max(0, Number(params.get("page")) - 1 || 0), pages - 1);
  const setPage = (p: number) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (p > 0) next.set("page", String(p + 1));
        else next.delete("page");
        return next;
      },
      { replace: true },
    );
  const paged = { page, pages, setPage, items: shown.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE) };
  const plural = info.past.label.toLowerCase();

  return (
    <Shell back={{ to: `/${info.slug}`, label: info.gameName }}>
      <section className={`${ui.panel} ${styles.oldPies}`}>
        <h2 className={ui.panelTitle}>{info.past.label}</h2>
        <div className={`${ui.seg} ${styles.filters}`} role="group" aria-label="Show">
          {(
            [
              ["all", "All"],
              ["played", "Played"],
              ["notPlayed", "Not played"],
            ] as const
          ).map(([key, label]) => (
            <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>
              {label}
            </button>
          ))}
        </div>
        {failed ? (
          <p className={ui.error}>Couldn't load the {plural}. Try again in a moment.</p>
        ) : !days ? (
          <p className={ui.muted}>Loading…</p>
        ) : !shown.length ? (
          <p className={ui.muted}>
            {!days.length ? `No ${plural} yet.` : filter === "notPlayed" ? `You've played every ${info.noun}. Nice!` : "Nothing here yet."}
          </p>
        ) : (
          <>
            <ul className={styles.list}>
              {paged.items.map((d) => (
                <li key={d.day} className={styles.row}>
                  <div>
                    <div className={styles.rowTitle}>{info.name(d.number)}</div>
                    <div className={styles.rowSub}>
                      {d.day === today ? "Today" : shortDate(d.day)}
                      {d.play?.finished
                        ? ` · ${d.play.total}${d.play.top != null ? ` · Top ${d.play.top}%` : ""}`
                        : d.play
                          ? " · started"
                          : d.day === today
                            ? " · not played yet"
                            : " · missed"}
                    </div>
                  </div>
                  <Link
                    className={`${ui.btn} ${styles.linkBtn} ${d.play?.finished ? "" : `${ui.primary} ${styles.onAmber}`} ${styles.small}`}
                    to={`/${info.slug}/daily/${d.day}`}
                    state={{ from: here }}
                  >
                    {d.play?.finished ? "Results" : d.play ? "Continue" : "Play"}
                  </Link>
                </li>
              ))}
            </ul>
            <Pager {...paged} />
          </>
        )}
      </section>
    </Shell>
  );
}
