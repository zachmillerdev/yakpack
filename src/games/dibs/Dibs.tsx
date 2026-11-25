import { useCallback, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { loadName } from "../../lib/rooms/tickets";
import { useArrivedByMove } from "../../lib/rooms/GameSwitch";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useFixScrollAfterKeyboard } from "../ballpark/lib/viewport";
import { CODE_PATTERN } from "./protocol";
import { tickets } from "./lib/useRoom";
import DailyCard from "./components/DailyCard";
import FriendsCard from "./components/FriendsCard";
import StatsCard from "./components/StatsCard";
import Room from "./components/Room";
import styles from "./Dibs.module.css";
import type { BackLink } from "../../lib/daily/useBackToDaily";

/** On the home screen, `invite` is a room code to offer joining (from a ?room= link, or after a failed join). */
type Screen = { kind: "home"; message?: string; invite?: string } | { kind: "room"; code: string; name: string; movedBy?: string };

/**
 * Dibs: find words by tracing neighbouring letters in a grid. The Daily (one 5×5 grid for everyone, 2 minutes) and
 * Play with friends (rooms of up to 8, where the first to find a word calls dibs on it). Each grid has a theme, whose words
 * score double, and a hidden long word worth 20. The address is /dibs, or /dibs?room=CODE while you're in a room.
 */
export default function Dibs() {
  useDocumentTitle("Dibs · Yak Pack", "/icons/dibs.svg");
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
    <DibsShell banner={screen.kind === "home"} header={screen.kind !== "room"}>
      {screen.kind === "home" && (
        <div className={styles.cards}>
          <div className={styles.areaDaily}>
            <DailyCard />
          </div>
          <StatsCard className={styles.areaStats} />
          <div className={styles.areaFriends}>
            <FriendsCard
              key={screen.message ?? screen.invite ?? "home"}
              invite={screen.invite}
              message={screen.message}
              onEnterRoom={enterRoom}
            />
          </div>
        </div>
      )}
      {screen.kind === "room" && <Room key={screen.code} code={screen.code} name={screen.name} movedBy={screen.movedBy} onExit={goHome} />}
    </DibsShell>
  );
}

/** Dibs' page frame and header. Only the home screen (`banner`) shows the big title and tagline. */
export function DibsShell({
  children,
  banner = false,
  back,
  header = true,
  logo = true,
}: {
  children: ReactNode;
  banner?: boolean;
  back?: BackLink;
  header?: boolean;
  /** Left out under just a back link ("All words", opened from a room). */
  logo?: boolean;
}) {
  useFixScrollAfterKeyboard();
  return (
    <div className={styles.page}>
      <div className={styles.wrap}>
        {header && (
          <header className={banner ? "" : styles.compact}>
            <Link className={styles.back} to={back?.to ?? "/"} state={back?.state}>
              ← {back?.label ?? "Yak Pack"}
            </Link>
            {logo && (
              <h1 className={styles.title}>
                Dib<span>s</span>
              </h1>
            )}
            <p className={styles.tagline}>How many words can you find? Call dibs before your friends do.</p>
          </header>
        )}
        {children}
      </div>
    </div>
  );
}
