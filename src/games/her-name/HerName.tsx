import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useFixScrollAfterKeyboard } from "../../lib/viewport";
import RollCallCard from "./components/RollCallCard";
import NameThemAllCard from "./components/NameThemAllCard";
import Sky from "./components/Sky";
import HelpSheet from "../../lib/ui/HelpSheet";
import daily from "../../lib/daily/DailyPages.module.css";
import styles from "./HerName.module.css";
import { DAILY_ROUNDS, ROUND_SECONDS, TIERS } from "./settings";
import type { BackLink } from "../../lib/daily/useBackToDaily";

/**
 * Her name: name a woman, the less famous the better. The Daily roll call (5 timed rounds, each a category: name one woman in
 * it, scored by how well known she is) and Name them all (no timer, your list just keeps growing). The women are every one with a
 * Wikipedia article in 10+ languages (scripts/her-name/build.mjs).
 */
export default function HerName() {
  useDocumentTitle("Her name · Yak Pack", "/icons/her-name.svg");
  return (
    <HerNameShell banner>
      <div className={styles.cards}>
        <RollCallCard />
        <NameThemAllCard />
      </div>
    </HerNameShell>
  );
}

/** Her name's page frame and header. Only the home screen (`banner`) shows the big title. */
export function HerNameShell({
  children,
  banner = false,
  back,
  header = true,
}: {
  children: ReactNode;
  banner?: boolean;
  back?: BackLink;
  header?: boolean;
}) {
  useFixScrollAfterKeyboard();
  const [help, setHelp] = useState(false);
  return (
    <div className={styles.page} data-scenery>
      <Sky />
      <div className={styles.wrap}>
        {header && (
          <header className={`${styles.top} ${banner ? "" : styles.compact}`}>
            <Link className={styles.back} to={back?.to ?? "/"} state={back?.state}>
              ← {back?.label ?? "Yak Pack"}
            </Link>
            <button className={daily.helpBtn} type="button" aria-label="How to play" title="How to play" onClick={() => setHelp(true)}>
              ?
            </button>
            <div className={styles.titleRow}>
              <h1 className={styles.title}>
                Her <span>name</span>
                <span className={styles.titleHeart} aria-hidden="true">
                  💗
                </span>
              </h1>
              <p className={styles.tagline}>Name a woman. The less famous, the better.</p>
            </div>
          </header>
        )}
        {children}
      </div>
      {help && (
        <HelpSheet onClose={() => setHelp(false)}>
          <li>
            <strong>Daily roll call</strong>: {DAILY_ROUNDS} rounds of {ROUND_SECONDS} seconds. Each has a topic, and you name one woman who
            fits. A wrong guess costs nothing.
          </li>
          <li>
            The less famous she is, the more she's worth:{" "}
            <strong>
              {TIERS[0].points} to {TIERS.at(-1)!.points} points
            </strong>
            .
          </li>
          <li>Her full name or the name she's known by. Small typos are fine.</li>
          <li>
            <strong>Name them all</strong>: list every famous woman you can think of. No timer.
          </li>
        </HelpSheet>
      )}
    </div>
  );
}
