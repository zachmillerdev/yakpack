import { useEffect, useMemo, useState } from "react";
import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { CATEGORIES } from "../categories";
import { loadWomen, type Woman, type Women } from "../women";
import { fetchNamed, flushNamed, queueNamed, type Named } from "../lib/list";
import NamingBox, { NamedList } from "../components/NamingBox";
import { HerNameShell } from "../HerName";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../HerName.module.css";

const DAY_MS = 24 * 60 * 60 * 1000;
const PAGE = 60;

/**
 * /her-name/all: Name them all. No timer and 1 point each: every woman you name joins your list for good (saved to
 * the server in batches, see lib/list.ts). Shows this visit's names, then your whole list by category.
 */
export default function NameThemAll() {
  useDocumentTitle("Name them all · Her name", "/icons/her-name.svg");
  const [women, setWomen] = useState<Women | null>(null);
  const [named, setNamed] = useState<Named | null>(null);
  const [failed, setFailed] = useState(false);
  /** This visit's names, newest first. */
  const [justNow, setJustNow] = useState<number[]>([]);
  const [filter, setFilter] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadWomen(), fetchNamed()]).then(
      ([w, n]) => {
        if (cancelled) return;
        setWomen(w);
        setNamed(n);
      },
      () => !cancelled && setFailed(true),
    );
    // Save every few seconds while typing, and when leaving.
    const id = setInterval(() => void flushNamed(), 3000);
    const leave = () => void flushNamed();
    window.addEventListener("pagehide", leave);
    return () => {
      cancelled = true;
      clearInterval(id);
      window.removeEventListener("pagehide", leave);
      void flushNamed();
    };
  }, []);

  // Your list, newest first, and how many in each category.
  const list = useMemo(() => {
    if (!women || !named) return [];
    return [...named.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => women.byId.get(id))
      .filter((w): w is Woman => !!w);
  }, [women, named]);
  const byCategory = useMemo(() => {
    if (!women) return [];
    const ranks = new Set(list.map((w) => w.rank));
    return CATEGORIES.map((c) => ({ c, count: (women.categories.get(c.id) ?? []).filter((r) => ranks.has(r)).length }))
      .filter((x) => x.count > 0)
      .sort((a, b) => b.count - a.count);
  }, [women, list]);

  if (failed)
    return (
      <HerNameShell back={{ to: "/her-name", label: "Her name" }}>
        <section className={ui.panel}>
          <p className={ui.error}>Couldn't load your list. Check your connection and try again.</p>
        </section>
      </HerNameShell>
    );
  if (!women || !named)
    return (
      <HerNameShell back={{ to: "/her-name", label: "Her name" }}>
        <p className={styles.loading}>Getting the list ready…</p>
      </HerNameShell>
    );

  const add = (w: Woman) => {
    queueNamed(w.id);
    setNamed(new Map(named).set(w.id, Date.now()));
    setJustNow((j) => [w.id, ...j]);
  };
  const today = [...named.values()].filter((t) => Date.now() - t < DAY_MS).length;
  const recent = justNow.length ? justNow.map((id) => women.byId.get(id)!) : list.slice(0, 5);
  const allowed = filter ? new Set(women.categories.get(filter) ?? []) : null;
  const filtered = allowed ? list.filter((w) => allowed.has(w.rank)) : list;
  const numberOf = new Map([...named.entries()].sort((a, b) => a[1] - b[1]).map(([id], i) => [id, i + 1]));

  return (
    <HerNameShell back={{ to: "/her-name", label: "Her name" }}>
      <div className={styles.playGrid}>
        <section className={ui.panel}>
          <h2 className={styles.prompt}>Name them all</h2>
          <p className={styles.note}>Any woman, any time. Your list keeps growing.</p>
          <NamingBox women={women} named={new Set(named.keys())} onName={add} label="Name a woman" />
          <div className={styles.stats}>
            <div className={styles.stat}>
              <b>{named.size.toLocaleString()}</b>
              <span>named</span>
            </div>
            <div className={styles.stat}>
              <b>+{today}</b>
              <span>today</span>
            </div>
            <div className={styles.stat}>
              <b>{list.filter((w) => w.tier === 3).length}</b>
              <span>deep cuts</span>
            </div>
          </div>
        </section>
        <div>
          {recent.length > 0 && (
            <>
              <p className={styles.listHead}>{justNow.length ? "Just now" : "Last added"}</p>
              <NamedList
                women={recent.slice(0, 8)}
                two
                fresh={justNow.length > 0}
                renderBadge={(w) => <span className={`${styles.badge} ${styles.t0}`}>#{numberOf.get(w.id)}</span>}
              />
            </>
          )}
        </div>
      </div>

      {list.length > 0 && (
        <section className={ui.panel}>
          <span className={styles.kicker}>Your list · {list.length.toLocaleString()}</span>
          <div className={styles.chips}>
            {byCategory.map(({ c, count }) => (
              <button
                key={c.id}
                type="button"
                className={styles.chip}
                aria-pressed={filter === c.id}
                onClick={() => {
                  setFilter(filter === c.id ? null : c.id);
                  setShown(PAGE);
                }}
              >
                {c.title} {count}
              </button>
            ))}
          </div>
          <div className={styles.gap}>
            <NamedList
              women={filtered.slice(0, shown)}
              two
              renderBadge={(w) => <span className={`${styles.badge} ${styles[`t${w.tier}`]}`}>#{numberOf.get(w.id)}</span>}
            />
          </div>
          {filtered.length > shown && (
            <button className={`${ui.btn} ${styles.gap}`} type="button" onClick={() => setShown(shown + PAGE)}>
              Show more
            </button>
          )}
        </section>
      )}
    </HerNameShell>
  );
}
