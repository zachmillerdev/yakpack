import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { CODE_PATTERN } from "./protocol";
import { loadTicket } from "./lib/storage";
import Home from "./components/Home";
import Room from "./components/Room";
import { clampScroll } from "./lib/viewport";
import TapDebug from "./components/TapDebug";
import styles from "./Ballpark.module.css";

type Screen =
  | { kind: "home"; message?: string }
  | { kind: "room"; code: string; name: string };

/**
 * Ballpark: guess the answer, scored on how close you get. Play in a room of up to 8.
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
    <BallparkShell banner={screen.kind === "home"}>
        {screen.kind === "home" && (
          <Home
            key={screen.message ?? "home"}
            initialCode={CODE_PATTERN.test(linkedCode) ? linkedCode : ""}
            message={screen.message}
            onEnterRoom={enterRoom}
          />
        )}
        {screen.kind === "room" && <Room key={screen.code} code={screen.code} name={screen.name} onExit={goHome} />}
    </BallparkShell>
  );
}

interface ShellProps {
  children: ReactNode;
  back?: { to: string; label: string };
  /** Show the big Ballpark title on phones too. Only the Ballpark home page does; elsewhere phones get just the back link, to save space. */
  banner?: boolean;
}

/** Ballpark's page frame and header, shared by the game, the history page and the results page. */
export function BallparkShell({ children, back = { to: "/games", label: "The Yak Pack" }, banner = false }: ShellProps) {
  useFixScrollAfterKeyboard();
  return (
    <div className={styles.page}>
      {debugOn() && <TapDebug />}
      <div className={styles.wrap}>
        <header className={`${styles.top} ${banner ? "" : styles.compact}`}>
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

/**
 * Phones scroll the page up to make room for the keyboard, and when the keyboard closes they can leave it
 * scrolled past the end of the page. When the visible area changes size, scroll back to the real bottom.
 */
function useFixScrollAfterKeyboard() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => {
      clampScroll();
      // Once more after the keyboard's closing animation has finished.
      clearTimeout(timer);
      timer = setTimeout(clampScroll, 350);
    };
    vv.addEventListener("resize", onResize);
    return () => {
      vv.removeEventListener("resize", onResize);
      clearTimeout(timer);
    };
  }, []);
}

/** ?debug turns on the tap debugger for the rest of this tab's visit (it survives the address changing). */
function debugOn(): boolean {
  try {
    if (new URLSearchParams(location.search).has("debug")) sessionStorage.setItem("ballpark-debug", "1");
    return sessionStorage.getItem("ballpark-debug") === "1";
  } catch {
    return false;
  }
}
