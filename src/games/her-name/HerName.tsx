import type { ReactNode } from "react";
import { Link } from "react-router";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useFixScrollAfterKeyboard } from "../ballpark/lib/viewport";
import RollCallCard from "./components/RollCallCard";
import NameThemAllCard from "./components/NameThemAllCard";
import styles from "./HerName.module.css";
import type { BackLink } from "../../lib/daily/useBackToDaily";

/**
 * Her name: how many women can you name? The Daily roll call (2 timed rounds, each a category, scored by how well
 * known each woman is) and Name them all (no timer, your list just keeps growing). The women are every one with a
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
  return (
    <div className={styles.page}>
      <div className={styles.wrap}>
        {header && (
          <header className={`${styles.top} ${banner ? "" : styles.compact}`}>
            <Link className={styles.back} to={back?.to ?? "/"} state={back?.state}>
              ← {back?.label ?? "Yak Pack"}
            </Link>
            <div className={styles.titleRow}>
              <h1 className={styles.title}>
                Her <span>name</span>
                <span className={styles.titleHeart} aria-hidden="true">
                  💗
                </span>
              </h1>
              <p className={styles.tagline}>How many women can you name?</p>
            </div>
          </header>
        )}
        {children}
      </div>
    </div>
  );
}
