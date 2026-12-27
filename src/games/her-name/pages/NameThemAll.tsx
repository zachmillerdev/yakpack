import { useEffect, useMemo, useState } from "react";
import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { CATEGORIES } from "../categories";
import { TIERS } from "../settings";
import { loadWomen, type Woman, type Women } from "../women";
import { fetchNamed, flushNamed, queueNamed, type Named } from "../lib/list";
import NamingBox, { NamedList } from "../components/NamingBox";
import { HerNameShell } from "../HerName";
import { startMusic, stopMusic } from "../../../lib/sound";
import Disputes from "../../../lib/ui/Disputes";
import { useRejected } from "../../../lib/useRejected";
import SoundToggle from "../../../lib/ui/SoundToggle";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../HerName.module.css";

const DAY_MS = 24 * 60 * 60 * 1000;
const PAGE = 60;
/** Fields shown as chips before More. */
const TOP_CHIPS = 3;

/**
 * /her-name/all: Name them all. No timer and 1 point each: every woman you name joins your list for good (saved to
 * the server in batches, see lib/list.ts). Your list is underneath, newest first, with chips for your top fields.
 */
export default function NameThemAll() {
  useDocumentTitle("Name them all · Her name", "/icons/her-name.svg");
  const [women, setWomen] = useState<Women | null>(null);
  const [named, setNamed] = useState<Named | null>(null);
  const [failed, setFailed] = useState(false);
  /** The woman you named last on this visit, highlighted at the top of your list. */
  const [lastAdded, setLastAdded] = useState<number | null>(null);
  const [allChips, setAllChips] = useState(false);
  const [filter, setFilter] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const [rejected, reject] = useRejected("all");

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

  // Music while you're here (there's no clock).
  useEffect(() => {
    startMusic("barrioBloom");
    return stopMusic;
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
    return CATEGORIES.filter((c) => c.field)
      .map((c) => ({ c, count: (women.categories.get(c.id) ?? []).filter((r) => ranks.has(r)).length }))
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
    setLastAdded(w.id);
  };
  const today = [...named.values()].filter((t) => Date.now() - t < DAY_MS).length;
  const allowed = filter ? new Set(women.categories.get(filter) ?? []) : null;
  const filtered = allowed ? list.filter((w) => allowed.has(w.rank)) : list;
  const numberOf = new Map([...named.entries()].sort((a, b) => a[1] - b[1]).map(([id], i) => [id, i + 1]));
  // A few chips: your top fields (and the one you're looking at), the rest behind More.
  const chips = allChips ? byCategory : byCategory.filter((x, i) => i < TOP_CHIPS || x.c.id === filter);
  const pick = (id: string | null) => {
    setFilter(id);
    setShown(PAGE);
  };

  return (
    <HerNameShell back={{ to: "/her-name", label: "Her name" }}>
      <div className={styles.column}>
        <section className={`${ui.panel} ${styles.topCard}`}>
          <div className={styles.barTitle}>
            <div className={styles.roundHead}>
              <div>
                <h2 className={styles.prompt}>Name them all</h2>
                <p className={styles.note}>Any woman, any time. Your list keeps growing.</p>
              </div>
              <SoundToggle className={styles.sound} />
            </div>
          </div>
          <div className={`${styles.stats} ${styles.barStats}`}>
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
          <div className={styles.barBox}>
            <NamingBox
              women={women}
              named={new Set(named.keys())}
              onName={add}
              onReject={(typed) => reject(typed, null)}
              label="Name a woman"
            />
            {/* No round to end here, so just the last few, under the box. */}
            <Disputes game="her-name" rejected={rejected.slice(-3)} className={styles.disputes} />
          </div>
        </section>

        {list.length > 0 && (
          <div>
            <div className={styles.listTop}>
              <span className={styles.kicker}>Your list</span>
              <span className={ui.muted}>newest first</span>
            </div>
            <div className={styles.chips}>
              <button type="button" className={styles.chip} aria-pressed={filter === null} onClick={() => pick(null)}>
                All {list.length.toLocaleString()}
              </button>
              {chips.map(({ c, count }) => (
                <button
                  key={c.id}
                  type="button"
                  className={styles.chip}
                  aria-pressed={filter === c.id}
                  onClick={() => pick(filter === c.id ? null : c.id)}
                >
                  {c.title} {count}
                </button>
              ))}
              {byCategory.length > TOP_CHIPS && (
                <button type="button" className={`${styles.chip} ${styles.miss}`} onClick={() => setAllChips(!allChips)}>
                  {allChips ? "Fewer" : "More…"}
                </button>
              )}
            </div>
            <div className={styles.gap}>
              <NamedList
                women={filtered.slice(0, shown)}
                wide
                fresh={lastAdded != null && filtered[0]?.id === lastAdded}
                renderBadge={(w) => <ListBadge woman={w} number={numberOf.get(w.id)} />}
              />
            </div>
            {filtered.length > shown && (
              <button className={`${ui.btn} ${styles.gap}`} type="button" onClick={() => setShown(shown + PAGE)}>
                Show more
              </button>
            )}
          </div>
        )}
      </div>
    </HerNameShell>
  );
}

/** Only rare names get a label ("Under the radar", "❤️‍🔥 Deep cut"); the rest show the order you named them. */
function ListBadge({ woman, number }: { woman: Woman; number?: number }) {
  if (woman.tier === 3) return <span className={`${styles.badge} ${styles.t3} ${styles.deepCut}`}>❤️‍🔥 {TIERS[3].label}</span>;
  if (woman.tier === 2) return <span className={`${styles.badge} ${styles.radar}`}>{TIERS[2].label}</span>;
  return <span className={styles.order}>#{number}</span>;
}
