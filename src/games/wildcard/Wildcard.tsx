import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { loadName } from "../../lib/rooms/tickets";
import { useArrivedByMove, useOpenedFromHome } from "../../lib/rooms/GameSwitch";
import RecentGames from "../../lib/ui/RecentGames";
import { CODE_PATTERN } from "./protocol";
import { tickets } from "./lib/useRoom";
import FriendsCard from "../../lib/rooms/FriendsCard";
import Room from "./components/Room";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useFixScrollAfterKeyboard } from "../../lib/viewport";
import type { BackLink } from "../../lib/daily/useBackToDaily";
import { DAILY_ROUNDS, ROUND_SECONDS, TIERS, MAX_PLAYERS } from "./settings";
import DailyCard from "./components/DailyCard";
import ui from "../../lib/ui/ui.module.css";
import sheet from "../../lib/daily/DailyPages.module.css";
import styles from "./Wildcard.module.css";
import { focusOnLoad } from "../../lib/focusOnLoad";

type Screen = { kind: "home"; message?: string } | { kind: "room"; code: string; name: string; movedBy?: string };

/**
 * Wildcard: name an animal that fits each category; the less known it is, the more it scores. The Daily hand (5
 * rounds of 30 seconds), or with friends in a room. The address is /wildcard, or /wildcard?room=CODE while you're in a
 * room. The animals are every one with an English Wikipedia article (scripts/wildcard/build.mjs).
 */
export default function Wildcard() {
  useDocumentTitle("Wildcard · Yak Pack", "/icons/wildcard.svg");
  const [help, setHelp] = useState(false);
  const [params, setParams] = useSearchParams();
  const linkedCode = (params.get("room") ?? "").toUpperCase();
  const arrived = useArrivedByMove();
  const navigate = useNavigate();
  const fromHome = useOpenedFromHome();
  const [screen, setScreen] = useState<Screen>(() => {
    if (!CODE_PATTERN.test(linkedCode)) return { kind: "home" };
    if (arrived) return { kind: "room", code: linkedCode, name: arrived.name, movedBy: arrived.movedBy };
    return { kind: "room", code: linkedCode, name: tickets.load(linkedCode)?.name ?? loadName() };
  });
  const enterRoom = useCallback(
    (code: string, name: string) => {
      setParams({ room: code }, { replace: true });
      setScreen({ kind: "room", code, name });
    },
    [setParams],
  );
  const goHome = useCallback(
    (message?: string) => {
      // Leaving a room made or joined on Yak Pack's home page goes back there (problems still show here).
      if (fromHome && !message) {
        void navigate("/");
        return;
      }
      setParams({}, { replace: true });
      setScreen({ kind: "home", message });
    },
    [setParams, fromHome, navigate],
  );

  if (screen.kind === "room")
    return (
      <WildcardShell header={false}>
        <Room key={screen.code} code={screen.code} name={screen.name} movedBy={screen.movedBy} onExit={goHome} />
      </WildcardShell>
    );
  return (
    <WildcardShell banner onHelp={() => setHelp(true)}>
      {/* Two columns on desktop: the Daily hand and your games on the left, play with friends on the right. */}
      <div className={styles.home}>
        <div className={styles.homeDaily}>
          <DailyCard />
        </div>
        <div className={styles.homeFriends}>
          <FriendsCard
            game="wildcard"
            titleClass={styles.cardTitle}
            about={`Everyone names an animal each round. Up to ${MAX_PLAYERS} players.`}
            key={screen.message ?? "home"}
            message={screen.message}
            onEnterRoom={enterRoom}
          />
        </div>
        <div className={styles.homeRecent}>
          <RecentGames gameType="wildcard" />
        </div>
      </div>
      {help && <HelpSheet onClose={() => setHelp(false)} />}
    </WildcardShell>
  );
}

/** How to play (the ? button): a sheet that slides up on phones, a dialog with ✕ on wider screens. */
function HelpSheet({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className={sheet.sheetBack} onClick={onClose}>
      <div
        className={`${sheet.sheet} ${styles.help}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={sheet.grab} aria-hidden="true" />
        <div className={sheet.sheetHead}>
          <h2 id="help-title" className={sheet.sheetTitle}>
            How to play
          </h2>
          <button className={sheet.close} type="button" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>
        <ol>
          <li>
            Name <b>one animal</b> that fits the category. Your first one that fits is locked in.
          </li>
          <li>
            Points go by how well known it is:{" "}
            {TIERS.map((t, i) => (
              <span key={t.name}>
                {i ? ", " : ""}
                {i === 4 ? <b>{`${t.name} ${t.points}`}</b> : `${t.name} ${t.points}`}
              </span>
            ))}
            .
          </li>
          <li>A guess that's not an animal or doesn't fit costs nothing. Keep trying until time runs out.</li>
          <li>
            <b>Daily hand</b>: the same {DAILY_ROUNDS} categories for everyone, {ROUND_SECONDS} seconds each.
          </li>
        </ol>
        {/* BirdLife's maps and AVONET are credited as their licenses ask. */}
        <p className={styles.credits}>
          Animals and fame from Wikipedia, Wikidata and Google Books. Where animals live: GBIF, and for birds BirdLife International and
          Handbook of the Birds of the World (2019) range maps, via AVONET (Tobias et al. 2022).
        </p>
        <button className={`${ui.btn} ${ui.primary} ${styles.full}`} type="button" onClick={onClose} autoFocus={focusOnLoad()}>
          Got it
        </button>
      </div>
    </div>
  );
}

/** Wildcard's page frame and header. Only the home screen (`banner`) shows the big title. */
export function WildcardShell({
  children,
  banner = false,
  back,
  header = true,
  logo = true,
  onHelp,
}: {
  children: ReactNode;
  banner?: boolean;
  back?: BackLink;
  header?: boolean;
  /** false: just the back link (the Daily hand's How it works). The title's left out under "← Wildcard" too. */
  logo?: boolean;
  onHelp?: () => void;
}) {
  useFixScrollAfterKeyboard();
  return (
    <div className={styles.page}>
      <div className={styles.wrap}>
        {header && (
          <header className={`${styles.top} ${styles.headWrap} ${banner ? "" : styles.compact}`}>
            <Link className={styles.back} to={back?.to ?? "/"} state={back?.state}>
              ← {back?.label ?? "Yak Pack"}
            </Link>
            {/* Not under a "← Wildcard" back link: once is enough. */}
            {logo && back?.label !== "Wildcard" && <h1 className={styles.title}>Wildcard</h1>}
            {banner && <p className={styles.tagline}>Name animals. The rarer, the better.</p>}
            {onHelp && (
              <button className={styles.helpBtn} type="button" onClick={onHelp} aria-label="How to play">
                ?
              </button>
            )}
          </header>
        )}
        {children}
      </div>
    </div>
  );
}
