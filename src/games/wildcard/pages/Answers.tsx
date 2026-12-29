import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import type { DailyResults, WildcardGameResult } from "../../../lib/apiTypes";
import { DAY_PATTERN } from "../../../lib/daily/daily";
import { useFromState } from "../../../lib/daily/useBackToDaily";
import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { loadAnimals, normalizeName, type Animals } from "../animals";
import { fetchGame, fetchResults } from "../lib/dailyApi";
import { TIERS } from "../settings";
import { WildcardShell } from "../Wildcard";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Wildcard.module.css";

type Finished = Extract<DailyResults, { status: "finished" }>;

/** Shown before "Show all" in each tier (Famous to Wildcard): the long tiers start short. A search shows every match. */
const SHOWN = [Infinity, Infinity, Infinity, 40, 20];

/**
 * /wildcard/daily/:day/answers: once you've played a day's hand, every answer to each of its categories, by tier and
 * A to Z, with yours marked. A category at a time, each with a search.
 */
export default function Answers() {
  useDocumentTitle("Answers · Wildcard", "/icons/wildcard.svg");
  const { day = "" } = useParams();
  const fromState = useFromState();
  const [results, setResults] = useState<DailyResults | null>(null);
  const [game, setGame] = useState<WildcardGameResult | null>(null);
  const [animals, setAnimals] = useState<Animals | null>(null);
  const [failed, setFailed] = useState(false);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (!DAY_PATTERN.test(day)) return;
    let cancelled = false;
    fetchResults(day).then(
      (r) => {
        if (cancelled) return;
        setResults(r);
        if (r.status === "finished" && r.gameId)
          fetchGame(r.gameId).then(
            (g) => !cancelled && setGame(g),
            () => {},
          );
      },
      () => !cancelled && setFailed(true),
    );
    loadAnimals().then(
      (a) => !cancelled && setAnimals(a),
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, [day]);

  const back = { to: `/wildcard/daily/${day}`, label: "Results", ...(fromState ? { state: fromState } : {}) };
  const finished = results?.status === "finished" ? results : null;

  let body;
  if (failed || !DAY_PATTERN.test(day) || results?.status === "not_found") {
    body = (
      <p className={failed ? ui.error : ui.muted}>
        {failed ? "Couldn't load the answers. Try again in a moment." : "There's no hand for that day."}
      </p>
    );
  } else if (results && !finished) {
    body = (
      <p className={ui.muted}>
        Play this hand first, then see its answers. <Link to={`/wildcard/daily/${day}`}>Play it →</Link>
      </p>
    );
  } else if (!finished || !animals) {
    body = <p className={ui.muted}>Loading…</p>;
  }

  return (
    <WildcardShell back={back} logo={false} jungle={false}>
      <h2 className={styles.answersTitle}>Answers</h2>
      {body ?? <AnswerLists r={finished!} game={game} animals={animals!} current={current} setCurrent={setCurrent} />}
    </WildcardShell>
  );
}

function AnswerLists({
  r,
  game,
  animals,
  current,
  setCurrent,
}: {
  r: Finished;
  game: WildcardGameResult | null;
  animals: Animals;
  current: number;
  setCurrent: (i: number) => void;
}) {
  const yours = r.items.map((item, i) => game?.rounds.find((x) => x.category === item.id) ?? game?.rounds[i] ?? null);
  const item = r.items[current];
  const mine = yours[current];

  return (
    <div className={styles.answersGrid}>
      <div className={styles.answerTabs} role="tablist" aria-label="Categories">
        {r.items.map((c, i) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            id={`answers-tab-${i}`}
            aria-selected={i === current}
            aria-controls="answers-panel"
            className={i === current ? styles.answerTabOn : ""}
            onClick={() => setCurrent(i)}
          >
            {c.title}
            <small>{yours[i]?.name ?? (game ? "No answer" : "")}</small>
          </button>
        ))}
      </div>
      <div id="answers-panel" role="tabpanel" aria-labelledby={`answers-tab-${current}`}>
        {/* A new category starts a new search. */}
        <TierLists key={item.id} categoryId={item.id} animals={animals} yourAnimal={mine?.animal ?? null} />
      </div>
    </div>
  );
}

function TierLists({ categoryId, animals, yourAnimal }: { categoryId: string; animals: Animals; yourAnimal: number | null }) {
  const tiers = useMemo(() => animals.answersIn(categoryId), [animals, categoryId]);
  const [query, setQuery] = useState("");
  const [opened, setOpened] = useState<number[]>([]);
  const q = normalizeName(query);
  const lists = tiers.map((list) => (q ? list.filter((a) => normalizeName(a.name).includes(q)) : list));

  return (
    <>
      <input
        className={styles.answerSearch}
        type="search"
        placeholder="Search answers"
        aria-label="Search answers"
        autoComplete="off"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {lists.every((l) => !l.length) && <p className={ui.muted}>No answers match “{query.trim()}”.</p>}
      {lists.map((list, t) => {
        if (!list.length) return null;
        const shown = q || opened.includes(t) ? list : list.slice(0, SHOWN[t]);
        return (
          <div key={t} className={styles.answerTier}>
            <h3>
              <i style={{ background: `var(--t${t})` }} aria-hidden="true" />
              {TIERS[t].name}
              <small>{list.length.toLocaleString("en-US")}</small>
              <span>{TIERS[t].points} pts</span>
            </h3>
            <ul>
              {shown.map((a) => (
                <li key={a.index} className={a.id === yourAnimal ? styles.yours : ""}>
                  <Highlight name={a.name} query={query.trim()} />
                  {a.id === yourAnimal && <small> ← you</small>}
                </li>
              ))}
            </ul>
            {shown.length < list.length && (
              <button className={styles.showAll} type="button" onClick={() => setOpened([...opened, t])}>
                Show all {list.length.toLocaleString("en-US")}
              </button>
            )}
          </div>
        );
      })}
    </>
  );
}

/** The name with the search's letters marked, where they're in it as typed (ignoring case). */
function Highlight({ name, query }: { name: string; query: string }) {
  const i = query ? name.toLowerCase().indexOf(query.toLowerCase()) : -1;
  if (i < 0) return <>{name}</>;
  return (
    <>
      {name.slice(0, i)}
      <mark>{name.slice(i, i + query.length)}</mark>
      {name.slice(i + query.length)}
    </>
  );
}
