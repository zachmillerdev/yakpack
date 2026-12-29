import { useCallback, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { loadName } from "../../lib/rooms/tickets";
import { CODE_PATTERN } from "./protocol";
import { tickets } from "./lib/useRoom";
import FriendsCard from "../../lib/rooms/FriendsCard";
import Room from "./components/Room";
import HelpSheet from "./components/HelpSheet";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useArrivedByMove, useOpenedFrom } from "../../lib/rooms/GameSwitch";
import { useFixScrollAfterKeyboard } from "../../lib/viewport";
import daily from "../../lib/daily/DailyPages.module.css";
import styles from "./Betcha.module.css";

type Screen = { kind: "home"; message?: string } | { kind: "room"; code: string; name: string; movedBy?: string };

/**
 * Betcha: two players face off over a category, bidding how many they can name, until one says "Prove it!". Rooms
 * only (2 to 4 players). The address is /betcha, or /betcha?room=CODE while you're in a room.
 */
export default function Betcha() {
  useDocumentTitle("Betcha · Yak Pack", "/icons/betcha.svg");
  const [params, setParams] = useSearchParams();
  const linkedCode = (params.get("room") ?? "").toUpperCase();
  const arrived = useArrivedByMove();
  const navigate = useNavigate();
  const openedFrom = useOpenedFrom();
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
    <BetchaShell banner={screen.kind === "home"} header={screen.kind !== "room"}>
      {screen.kind === "home" && (
        <FriendsCard
          game="betcha"
          titleClass={styles.cardTitle}
          key={screen.message ?? "home"}
          message={screen.message}
          onEnterRoom={enterRoom}
        />
      )}
      {screen.kind === "room" && <Room key={screen.code} code={screen.code} name={screen.name} movedBy={screen.movedBy} onExit={goHome} />}
    </BetchaShell>
  );
}

/** The page frame: the back link and How to play, and on the home screen (`banner`) the title and tagline. */
function BetchaShell({ children, banner = false, header = true }: { children: ReactNode; banner?: boolean; header?: boolean }) {
  useFixScrollAfterKeyboard();
  const [help, setHelp] = useState(false);
  return (
    <div className={styles.page}>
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
                Bet<span>cha</span>
              </h1>
              <p className={styles.tagline}>Betcha can't name that many. Prove it!</p>
            </div>
          </header>
        )}
        {children}
      </div>
      {help && <HelpSheet onClose={() => setHelp(false)} />}
    </div>
  );
}
