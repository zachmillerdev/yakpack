import { useCallback, useState, type ReactNode } from "react";
import HelpSheet from "./components/HelpSheet";
import daily from "../../lib/daily/DailyPages.module.css";
import { Link, useSearchParams } from "react-router";
import { loadName } from "../../lib/rooms/tickets";
import { useArrivedByMove } from "../../lib/rooms/GameSwitch";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useFixScrollAfterKeyboard } from "../ballpark/lib/viewport";
import { CODE_PATTERN } from "./protocol";
import { tickets } from "./lib/useRoom";
import Home from "./components/Home";
import Room from "./components/Room";
import styles from "./Slice.module.css";
import type { BackLink } from "../../lib/daily/useBackToDaily";

/** On the home screen, `invite` is a room code to offer joining (from a ?room= link, or after a failed join). */
type Screen = { kind: "home"; message?: string; invite?: string } | { kind: "room"; code: string; name: string; movedBy?: string };

/**
 * Slice: name the answers in a category, each worth its slice of 100 points. Play in a room of up to 8.
 * The address is /games/slice, or /games/slice?room=CODE while you're in a room. Opening a ?room= link joins that
 * room straight away if this browser has a name saved from before; otherwise it asks for a name first.
 */
export default function Slice() {
  useDocumentTitle("Slice · Yak Pack", "/icons/slice.svg");
  const [params, setParams] = useSearchParams();
  const linkedCode = (params.get("room") ?? "").toUpperCase();
  const arrived = useArrivedByMove();

  const [screen, setScreen] = useState<Screen>(() => {
    if (!CODE_PATTERN.test(linkedCode)) return { kind: "home" };
    // Already in this room (reconnecting), or invited: go straight in.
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
      // If only the name was the problem (taken, say), keep offering the same room.
      setScreen((s) => ({ kind: "home", message, invite: retry && s.kind === "room" ? s.code : undefined }));
    },
    [setParams],
  );

  return (
    <SliceShell banner={screen.kind === "home"} header={screen.kind !== "room"}>
      {screen.kind === "home" && (
        <Home key={screen.message ?? screen.invite ?? "home"} invite={screen.invite} message={screen.message} onEnterRoom={enterRoom} />
      )}
      {screen.kind === "room" && <Room key={screen.code} code={screen.code} name={screen.name} movedBy={screen.movedBy} onExit={goHome} />}
    </SliceShell>
  );
}

/**
 * Slice's page frame and header. Only the home screen (`banner`) shows the big title. `back` replaces
 * the link back to Yak Pack.
 */
export function SliceShell({
  children,
  banner = false,
  back,
  header = true,
  howToPlay = true,
  zoom,
}: {
  children: ReactNode;
  banner?: boolean;
  back?: BackLink;
  /** In a room, the room's own bar (code and Leave room) takes the header's place. */
  header?: boolean;
  /** The ? button, for Slice's How to play. Off on pages that only borrow Slice's look (/tv). */
  howToPlay?: boolean;
  /** Scale the whole page up this much, in the middle of the screen (/tv on a TV, laid out like a laptop's page). */
  zoom?: number;
}) {
  useFixScrollAfterKeyboard();
  const [help, setHelp] = useState(false);
  return (
    <div className={`${styles.page} ${zoom ? styles.zoomed : ""}`} style={zoom ? { zoom, minHeight: `${100 / zoom}vh` } : undefined}>
      <div className={styles.wrap}>
        {header && (
          <header className={`${styles.top} ${banner ? "" : styles.compact}`}>
            <Link className={styles.back} to={back?.to ?? "/"} state={back?.state}>
              ← {back?.label ?? "Yak Pack"}
            </Link>
            {howToPlay && (
              <button className={daily.helpBtn} type="button" aria-label="How to play" title="How to play" onClick={() => setHelp(true)}>
                ?
              </button>
            )}
            <div className={styles.titleRow}>
              <PieLogo />
              <div>
                <h1 className={styles.title}>Slice</h1>
                <p className={styles.tagline}>Grab the biggest slices of the pie.</p>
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

/** A pie with one slice pulled out. */
function PieLogo() {
  return (
    <svg className={styles.logo} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="30" cy="34" r="26" fill="#f0b45e" />
      <circle cx="30" cy="34" r="21" fill="#e2552f" />
      <path d="M30 34 L30 13 A21 21 0 0 1 48.2 23.5 Z" fill="#fff8ee" />
      <path d="M36 28 L36 6 A22 22 0 0 1 55 17 Z" fill="#e2552f" stroke="#f0b45e" strokeWidth="4" strokeLinejoin="round" />
    </svg>
  );
}
