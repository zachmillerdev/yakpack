import { useCallback, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useArrivedByMove, useOpenedFrom } from "../../lib/rooms/GameSwitch";
import { CODE_PATTERN } from "./protocol";
import { loadName, roomTickets } from "../../lib/rooms/tickets";
import Home from "./components/Home";
import Room from "./components/Room";
import HelpSheet from "./components/HelpSheet";
import Town from "./components/Town";
import daily from "../../lib/daily/DailyPages.module.css";
import { useFixScrollAfterKeyboard } from "../../lib/viewport";
import styles from "./Ballpark.module.css";
import type { BackLink } from "../../lib/daily/useBackToDaily";

type Screen = { kind: "home"; message?: string } | { kind: "room"; code: string; name: string; movedBy?: string };

/**
 * Ballpark: guess the answer, scored on how close you get. Play in a room of up to 8.
 * The address is /games/ballpark, or /games/ballpark?room=CODE while you're in a room, so a refresh or a shared link
 * lands in the right room. Opening a ?room= link joins straight away if this browser has a name saved from before;
 * otherwise it asks for a name first.
 */
export default function Ballpark() {
  useDocumentTitle("Ballpark · Yak Pack", "/icons/ballpark.svg");
  const [params, setParams] = useSearchParams();
  const linkedCode = (params.get("room") ?? "").toUpperCase();
  const arrived = useArrivedByMove();
  const navigate = useNavigate();
  const openedFrom = useOpenedFrom();

  const [screen, setScreen] = useState<Screen>(() => {
    if (!CODE_PATTERN.test(linkedCode)) return { kind: "home" };
    // (Arriving from a room that switched to this game: as the same name, saying who switched.)
    if (arrived) return { kind: "room", code: linkedCode, name: arrived.name, movedBy: arrived.movedBy };
    // Already in this room (a refresh, or reopening the tab), or invited with a name saved from an earlier game:
    // go straight in.
    const name = roomTickets.load(linkedCode)?.name ?? loadName();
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
      // Leaving a room made or joined on Yak Pack's home or Friends page goes back there (problems still show here).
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
    <BallparkShell banner={screen.kind === "home"} header={screen.kind !== "room"}>
      {screen.kind === "home" && <Home key={screen.message ?? "home"} message={screen.message} onEnterRoom={enterRoom} />}
      {screen.kind === "room" && <Room key={screen.code} code={screen.code} name={screen.name} movedBy={screen.movedBy} onExit={goHome} />}
    </BallparkShell>
  );
}

interface ShellProps {
  children: ReactNode;
  back?: BackLink;
  /** Show the big Ballpark title on phones too. Only the Ballpark home page does; elsewhere phones get just the back link, to save space. */
  banner?: boolean;
  /** In a room, the room's own row (code and Leave room, at the bottom) takes the header's place. */
  header?: boolean;
}

/** Ballpark's page frame and header, shared by the game, the history page and the results page. */
export function BallparkShell({ children, back = { to: "/", label: "Yak Pack" }, banner = false, header = true }: ShellProps) {
  useFixScrollAfterKeyboard();
  const [help, setHelp] = useState(false);
  return (
    <div className={styles.page} data-scenery>
      <Town />
      <div className={styles.wrap}>
        {header && (
          <header className={`${styles.top} ${banner ? "" : styles.compact}`}>
            <button className={daily.helpBtn} type="button" aria-label="How to play" title="How to play" onClick={() => setHelp(true)}>
              ?
            </button>
            <div>
              <Link className={styles.back} to={back.to} state={back.state}>
                ← {back.label}
              </Link>
              <h1 className={styles.title}>
                Ball<span>park</span>
              </h1>
              <p className={styles.tagline}>The closer you get, the more you score.</p>
            </div>
          </header>
        )}
        {children}
      </div>
      {help && <HelpSheet onClose={() => setHelp(false)} />}
    </div>
  );
}
