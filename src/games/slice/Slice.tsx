import { useCallback, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useFixScrollAfterKeyboard } from "../ballpark/lib/viewport";
import { CODE_PATTERN } from "./protocol";
import { tickets } from "./lib/useRoom";
import Home from "./components/Home";
import Room from "./components/Room";
import styles from "./Slice.module.css";

type Screen = { kind: "home"; message?: string } | { kind: "room"; code: string; name: string };

/**
 * Slice: name the answers in a category, each worth its slice of 100 points. Play in a room of up to 8.
 * The address is /games/slice, or /games/slice?room=CODE while you're in a room.
 */
export default function Slice() {
  useDocumentTitle("Slice · The Yak Pack", "/icons/slice.svg");
  const [params, setParams] = useSearchParams();
  const linkedCode = (params.get("room") ?? "").toUpperCase();

  const [screen, setScreen] = useState<Screen>(() => {
    const ticket = CODE_PATTERN.test(linkedCode) ? tickets.load(linkedCode) : null;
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
    <SliceShell banner={screen.kind === "home"}>
      {screen.kind === "home" && (
        <Home
          key={screen.message ?? "home"}
          initialCode={CODE_PATTERN.test(linkedCode) ? linkedCode : ""}
          message={screen.message}
          onEnterRoom={enterRoom}
        />
      )}
      {screen.kind === "room" && <Room key={screen.code} code={screen.code} name={screen.name} onExit={goHome} />}
    </SliceShell>
  );
}

/**
 * Slice's page frame and header. On phones, only the home screen (`banner`) shows the big title. `back` replaces
 * the link back to The Yak Pack.
 */
export function SliceShell({ children, banner = false, back }: { children: ReactNode; banner?: boolean; back?: { to: string; label: string } }) {
  useFixScrollAfterKeyboard();
  return (
    <div className={styles.page}>
      <div className={styles.wrap}>
        <header className={`${styles.top} ${banner ? "" : styles.compact}`}>
          <Link className={styles.back} to={back?.to ?? "/games"}>
            ← {back?.label ?? "The Yak Pack"}
          </Link>
          <div className={styles.titleRow}>
            <PieLogo />
            <div>
              <h1 className={styles.title}>Slice</h1>
              <p className={styles.tagline}>Take turns grabbing the biggest slices of the pie.</p>
            </div>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}

/** A pie with one slice pulled out. */
function PieLogo() {
  return (
    <svg className={styles.logo} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="30" cy="34" r="26" fill="#e9b872" />
      <circle cx="30" cy="34" r="21" fill="#c0392b" />
      <path d="M30 34 L30 13 A21 21 0 0 1 48.2 23.5 Z" fill="#fbf3e6" />
      <path d="M36 28 L36 6 A22 22 0 0 1 55 17 Z" fill="#c0392b" stroke="#e9b872" strokeWidth="4" strokeLinejoin="round" />
    </svg>
  );
}
