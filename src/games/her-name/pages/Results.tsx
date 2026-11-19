import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import type { HerNameGameResult } from "../../../lib/apiTypes";
import { longDate } from "../../../lib/daily/daily";
import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { fetchGame, rollCallName } from "../lib/dailyApi";
import { loadWomen, type Woman, type Women } from "../women";
import { NamedList, TierBadge } from "../components/NamingBox";
import { HerNameShell } from "../HerName";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../HerName.module.css";

/** /her-name/results/:id: one roll call in full: every woman named in each round, and the best-known ones missed. */
export default function Results() {
  useDocumentTitle("Roll call · Her name", "/icons/her-name.svg");
  const { id = "" } = useParams();
  const [game, setGame] = useState<HerNameGameResult | null>(null);
  const [women, setWomen] = useState<Women | null>(null);
  const [failed, setFailed] = useState(false);
  // Which rounds are open: all closed at first, so the whole roll call fits at a glance.
  const [open, setOpen] = useState<Set<number>>(() => new Set());

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchGame(id), loadWomen()]).then(
      ([g, w]) => {
        if (cancelled) return;
        setGame(g);
        setWomen(w);
      },
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, [id]);

  const back = game ? { to: `/her-name/daily/${game.day}`, label: rollCallName(game.number) } : { to: "/her-name", label: "Her name" };
  if (failed || (game && game.gameType !== "her-name"))
    return (
      <HerNameShell back={back}>
        <section className={ui.panel}>
          <p className={ui.muted}>Couldn't find that roll call.</p>
        </section>
      </HerNameShell>
    );
  if (!game || !women)
    return (
      <HerNameShell back={back}>
        <p className={styles.loading}>Loading…</p>
      </HerNameShell>
    );

  return (
    <HerNameShell back={back}>
      <section className={`${ui.panel} ${styles.center}`}>
        <span className={styles.kicker}>
          {rollCallName(game.number)} · {longDate(game.day)}
        </span>
        <p className={styles.bigScore}>{game.total} points</p>
        {!game.isYou && <p className={ui.muted}>Someone's roll call. Can you beat it?</p>}
      </section>
      <div className={styles.rounds}>
        {game.rounds.map((r, i) => {
          const named = r.named.map((wid) => women.byId.get(wid)).filter((w): w is Woman => !!w);
          const ids = new Set(r.named);
          const misses = (women.categories.get(r.category) ?? [])
            .filter((rank) => !ids.has(women.all[rank].id))
            .slice(0, 8)
            .map((rank) => women.all[rank]);
          const isOpen = open.has(i);
          return (
            <section key={i} className={ui.panel}>
              <button
                className={styles.roundBtn}
                type="button"
                aria-expanded={isOpen}
                onClick={() =>
                  setOpen((o) => {
                    const next = new Set(o);
                    if (!next.delete(i)) next.add(i);
                    return next;
                  })
                }
              >
                <span className={styles.kicker}>Round {i + 1}</span>
                <span className={styles.deepest}>
                  <b>{r.title}</b>
                  <b>{r.points}</b>
                </span>
                <span className={styles.note}>
                  {named.length} named
                  <span className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ""}`} aria-hidden="true">
                    ▾
                  </span>
                </span>
              </button>
              {isOpen && (
                <>
                  {misses.length > 0 && (
                    <>
                      <p className={`${styles.listHead} ${styles.gap}`}>Best-known misses</p>
                      <div className={styles.chips}>
                        {misses.map((w) => (
                          <span key={w.id} className={`${styles.chip} ${styles.miss}`}>
                            {w.name}
                          </span>
                        ))}
                      </div>
                    </>
                  )}
                  <p className={`${styles.listHead} ${styles.gap}`}>Named, in order</p>
                  <NamedList women={named} wide renderBadge={(w) => <TierBadge woman={w} />} />
                </>
              )}
            </section>
          );
        })}
      </div>
      <Link className={styles.textLink} to="/her-name/past-roll-calls">
        Past roll calls →
      </Link>
    </HerNameShell>
  );
}
