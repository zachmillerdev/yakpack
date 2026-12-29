import { useCallback, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { loadName, roomTickets } from "../../lib/rooms/tickets";
import { CODE_PATTERN } from "./protocol";
import FriendsCard from "../../lib/rooms/FriendsCard";
import Room from "./components/Room";
import HelpSheet from "./components/HelpSheet";
import Meadow from "./components/Meadow";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useArrivedByMove, useOpenedFrom } from "../../lib/rooms/GameSwitch";
import { useFixScrollAfterKeyboard } from "../../lib/viewport";
import daily from "../../lib/daily/DailyPages.module.css";
import styles from "./Hivemind.module.css";

type Screen = { kind: "home"; message?: string } | { kind: "room"; code: string; name: string; movedBy?: string };

/**
 * Hivemind: everyone answers a category and bets on having said the same as someone else (or, in Unique, the same as
 * nobody). Rooms only. The address is /hivemind, or /hivemind?room=CODE while you're in a room.
 */
export default function Hivemind() {
  useDocumentTitle("Hivemind · Yak Pack", "/icons/hivemind.svg");
  const [params, setParams] = useSearchParams();
  const linkedCode = (params.get("room") ?? "").toUpperCase();
  const arrived = useArrivedByMove();
  const navigate = useNavigate();
  const openedFrom = useOpenedFrom();
  const [screen, setScreen] = useState<Screen>(() => {
    if (!CODE_PATTERN.test(linkedCode)) return { kind: "home" };
    if (arrived) return { kind: "room", code: linkedCode, name: arrived.name, movedBy: arrived.movedBy };
    return { kind: "room", code: linkedCode, name: roomTickets.load(linkedCode)?.name ?? loadName() };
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
      if (openedFrom && !message) {
        void navigate(openedFrom);
        return;
      }
      setParams({}, { replace: true });
      setScreen({ kind: "home", message });
    },
    [setParams, openedFrom, navigate],
  );

  return (
    <HivemindShell banner={screen.kind === "home"} header={screen.kind !== "room"}>
      {screen.kind === "home" && (
        <FriendsCard
          game="hivemind"
          titleClass={styles.cardTitle}
          key={screen.message ?? "home"}
          message={screen.message}
          onEnterRoom={enterRoom}
        />
      )}
      {screen.kind === "room" && <Room key={screen.code} code={screen.code} name={screen.name} movedBy={screen.movedBy} onExit={goHome} />}
    </HivemindShell>
  );
}

/** The page frame: the back link and How to play, and on the home screen (`banner`) the title and tagline. */
function HivemindShell({ children, banner = false, header = true }: { children: ReactNode; banner?: boolean; header?: boolean }) {
  useFixScrollAfterKeyboard();
  const [help, setHelp] = useState(false);
  return (
    <div className={styles.page}>
      <Meadow />
      <div className={styles.wrap}>
        {header && (
          <header className={`${styles.top} ${banner ? "" : styles.compact}`}>
            <Link className={styles.back} to="/">
              ← Yak Pack
            </Link>
            <button className={daily.helpBtn} type="button" aria-label="How to play" title="How to play" onClick={() => setHelp(true)}>
              ?
            </button>
            <div className={styles.titleRow}>
              <h1 className={styles.title}>
                Hive<span>mind</span>
              </h1>
              <p className={styles.tagline}>Think alike, or think alone.</p>
            </div>
          </header>
        )}
        {children}
      </div>
      {help && <HelpSheet onClose={() => setHelp(false)} />}
    </div>
  );
}
