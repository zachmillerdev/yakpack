import { useCallback, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { CODE_PATTERN, type RoundCount } from "./protocol";
import { loadTicket } from "./lib/storage";
import Home from "./components/Home";
import Practice from "./components/Practice";
import Room from "./components/Room";
import styles from "./Ballpark.module.css";

type Screen =
  | { kind: "home"; message?: string }
  | { kind: "practice"; rounds: RoundCount }
  | { kind: "room"; code: string; name: string };

/**
 * Ballpark: guess the answer, scored on how close you get. Practice alone, or play in a room of up to 6.
 * The address is /games/ballpark, or /games/ballpark?room=CODE while you're in a room, so a refresh or a shared link
 * lands in the right room.
 */
export default function Ballpark() {
  useDocumentTitle("Ballpark · The Yak Pack");
  const [params, setParams] = useSearchParams();
  const linkedCode = (params.get("room") ?? "").toUpperCase();

  const [screen, setScreen] = useState<Screen>(() => {
    // Coming back to a room this browser is already in (a refresh, or reopening the tab)?
    const ticket = CODE_PATTERN.test(linkedCode) ? loadTicket(linkedCode) : null;
    return ticket ? { kind: "room", code: linkedCode, name: ticket.name } : { kind: "home" };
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
      setParams({}, { replace: true });
      setScreen({ kind: "home", message });
    },
    [setParams],
  );

  return (
    <BallparkShell>
        {screen.kind === "home" && (
          <Home
            key={screen.message ?? "home"}
            initialCode={CODE_PATTERN.test(linkedCode) ? linkedCode : ""}
            message={screen.message}
            onPractice={(rounds) => setScreen({ kind: "practice", rounds })}
            onEnterRoom={enterRoom}
          />
        )}
        {screen.kind === "practice" && <Practice rounds={screen.rounds} onExit={() => goHome()} />}
        {screen.kind === "room" && <Room key={screen.code} code={screen.code} name={screen.name} onExit={goHome} />}
    </BallparkShell>
  );
}

/** Ballpark's page frame and header, shared by the game, the history page and the results page. */
export function BallparkShell({ children, back = { to: "/games", label: "The Yak Pack" } }: { children: ReactNode; back?: { to: string; label: string } }) {
  return (
    <div className={styles.page}>
      <div className={styles.wrap}>
        <header className={styles.top}>
          <div>
            <Link className={styles.back} to={back.to}>
              ← {back.label}
            </Link>
            <h1 className={styles.title}>
              Ball<span>park</span>
            </h1>
            <p className={styles.tagline}>Guess the answer. The closer you get, the more you score.</p>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
