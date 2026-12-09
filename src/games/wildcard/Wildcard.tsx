import { useCallback, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { loadName } from "../../lib/rooms/tickets";
import { useArrivedByMove, useOpenedFromHome } from "../../lib/rooms/GameSwitch";
import RecentGames from "../ballpark/components/RecentGames";
import { CODE_PATTERN } from "./protocol";
import { tickets } from "./lib/useRoom";
import FriendsCard from "./components/FriendsCard";
import Room from "./components/Room";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useFixScrollAfterKeyboard } from "../ballpark/lib/viewport";
import type { BackLink } from "../../lib/daily/useBackToDaily";
import { DAILY_ROUNDS, ROUND_SECONDS, TIERS } from "./settings";
import DailyCard from "./components/DailyCard";
import ui from "../ballpark/components/ui.module.css";
import styles from "./Wildcard.module.css";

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
    <WildcardShell banner onHelp={() => setHelp((h) => !h)}>
      {help && <Help />}
      <DailyCard />
      <FriendsCard key={screen.message ?? "home"} message={screen.message} onEnterRoom={enterRoom} />
      <RecentGames gameType="wildcard" />
    </WildcardShell>
  );
}

/** How to play (the ? button). */
function Help() {
  return (
    <section className={`${ui.panel} ${styles.help}`}>
      <span className={styles.kicker}>How to play</span>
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
      {/* BirdLife's maps and AVONET are credited as their licences ask. */}
      <p className={styles.credits}>
        Animals and fame from Wikipedia and Wikidata. Where animals live: GBIF, and for birds BirdLife International and Handbook of the
        Birds of the World (2019) range maps, via AVONET (Tobias et al. 2022).
      </p>
    </section>
  );
}

/** Wildcard's page frame and header. Only the home screen (`banner`) shows the big title. */
export function WildcardShell({
  children,
  banner = false,
  back,
  header = true,
  onHelp,
}: {
  children: ReactNode;
  banner?: boolean;
  back?: BackLink;
  header?: boolean;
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
            <h1 className={styles.title}>
              Wild<b>card</b>
            </h1>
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
