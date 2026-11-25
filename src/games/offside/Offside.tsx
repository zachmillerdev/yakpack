import { useCallback, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { loadName } from "../../lib/rooms/tickets";
import RecentGames from "../ballpark/components/RecentGames";
import { CODE_PATTERN } from "./protocol";
import { tickets } from "./lib/useRoom";
import FriendsCard from "./components/FriendsCard";
import Room from "./components/Room";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useArrivedByMove } from "../../lib/rooms/GameSwitch";
import { useFixScrollAfterKeyboard } from "../ballpark/lib/viewport";
import daily from "../../lib/daily/DailyPages.module.css";
import DailyCard from "./components/DailyCard";
import HelpSheet from "./components/HelpSheet";
import { Flag } from "./components/Flag";
import styles from "./Offside.module.css";
import type { BackLink } from "../../lib/daily/useBackToDaily";

/** On the home screen, `invite` is a room code to offer joining (from a ?room= link, or after a failed join). */
type Screen = { kind: "home"; message?: string; invite?: string } | { kind: "room"; code: string; name: string; movedBy?: string };

/**
 * Offside: get the biggest number you can (Premier League goals, games) without going over a limit on another
 * (titles, games, clubs). The Daily is a team of 5 under a shared limit, the same question for everyone; with friends,
 * one player a question, scored out of 100. The address is /offside, or /offside?room=CODE while you're in a room.
 */
export default function Offside() {
  useDocumentTitle("Offside · Yak Pack", "/icons/offside.svg");
  const [params, setParams] = useSearchParams();
  const linkedCode = (params.get("room") ?? "").toUpperCase();
  const arrived = useArrivedByMove();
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
    (message?: string, retry?: boolean) => {
      setParams({}, { replace: true });
      setScreen((s) => ({ kind: "home", message, invite: retry && s.kind === "room" ? s.code : undefined }));
    },
    [setParams],
  );

  return (
    <OffsideShell banner={screen.kind === "home"} header={screen.kind !== "room"}>
      {screen.kind === "home" && (
        <div className={styles.homeGrid}>
          <DailyCard />
          <FriendsCard
            key={screen.message ?? screen.invite ?? "home"}
            invite={screen.invite}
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
                <p className={styles.tagline}>Pick Premier League players that rack up the biggest number, without going over the limit.</p>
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
