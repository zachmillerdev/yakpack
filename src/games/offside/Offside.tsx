import { useCallback, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { loadName } from "../../lib/rooms/tickets";
import RecentGames from "../../lib/ui/RecentGames";
import { CODE_PATTERN } from "./protocol";
import { tickets } from "./lib/useRoom";
import FriendsCard from "../../lib/rooms/FriendsCard";
import Room from "./components/Room";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useArrivedByMove, useOpenedFromHome } from "../../lib/rooms/GameSwitch";
import { useFixScrollAfterKeyboard } from "../../lib/viewport";
import daily from "../../lib/daily/DailyPages.module.css";
import DailyCard from "./components/DailyCard";
import HelpSheet from "./components/HelpSheet";
import { Flag } from "./components/Flag";
import { MAX_PLAYERS } from "./settings";
import styles from "./Offside.module.css";
import type { BackLink } from "../../lib/daily/useBackToDaily";

type Screen = { kind: "home"; message?: string } | { kind: "room"; code: string; name: string; movedBy?: string };

/**
 * Offside: get the biggest number you can (league goals, Champions League games) without going over a limit on another
 * (titles, games, clubs), or with only one kind of player (Spanish, defenders). The Daily is a team of 5 under a shared limit, the same question for everyone; with friends,
 * one player a question, scored out of 100. The address is /offside, or /offside?room=CODE while you're in a room.
 */
export default function Offside() {
  useDocumentTitle("Offside · Yak Pack", "/icons/offside.svg");
  const [params, setParams] = useSearchParams();
  const linkedCode = (params.get("room") ?? "").toUpperCase();
  const arrived = useArrivedByMove();
  const navigate = useNavigate();
  const fromHome = useOpenedFromHome();
  const [screen, setScreen] = useState<Screen>(() => {
    if (!CODE_PATTERN.test(linkedCode)) return { kind: "home" };
    // (Arriving from a room that switched to this game: as the same name, saying who switched.)
    if (arrived) return { kind: "room", code: linkedCode, name: arrived.name, movedBy: arrived.movedBy };
    const name = tickets.load(linkedCode)?.name ?? loadName();
    // With no name yet, the room gives you one ("Shy Yak"), to change in the lobby.
    return { kind: "room", code: linkedCode, name };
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

  return (
    <OffsideShell banner={screen.kind === "home"} header={screen.kind !== "room"}>
      {screen.kind === "home" && (
        <div className={styles.homeGrid}>
          <DailyCard />
          <FriendsCard
            game="offside"
            titleClass={styles.cardTitle}
            about={`Pick a player each round. Up to ${MAX_PLAYERS} players.`}
            key={screen.message ?? "home"}

            message={screen.message}
            onEnterRoom={enterRoom}
          />
          <RecentGames gameType="offside" />
        </div>
      )}
      {screen.kind === "room" && <Room key={screen.code} code={screen.code} name={screen.name} movedBy={screen.movedBy} onExit={goHome} />}
    </OffsideShell>
  );
}

/** Offside's page frame: the back link and How to play, and on the home screen (`banner`) the title and tagline. */
export function OffsideShell({
  children,
  banner = false,
  back,
  header = true,
}: {
  children: ReactNode;
  banner?: boolean;
  back?: BackLink;
  header?: boolean;
  logo?: boolean;
}) {
  useFixScrollAfterKeyboard();
  const [help, setHelp] = useState(false);
  return (
    <div className={styles.page}>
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
              <Flag className={styles.logo} />
              <div>
                <h1 className={styles.title}>Offside</h1>
                <p className={styles.tagline}>
                  Pick players from Europe's top leagues since 2012–13 that rack up the biggest number, without going offside.
                </p>
              </div>
            </div>
          </header>
        )}
        {children}
      </div>
      {help && <HelpSheet onClose={() => setHelp(false)} />}
    </div>
  );
}
