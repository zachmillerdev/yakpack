import { useCallback, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { loadName, roomTickets } from "../../lib/rooms/tickets";
import { useArrivedByMove, useOpenedFrom } from "../../lib/rooms/GameSwitch";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useFixScrollAfterKeyboard } from "../../lib/viewport";
import { CODE_PATTERN } from "./protocol";
import { HIDDEN_POINTS, MIN_WORD } from "./settings";
import DailyCard from "./components/DailyCard";
import FriendsCard from "../../lib/rooms/FriendsCard";
import StatsCard from "./components/StatsCard";
import Room from "./components/Room";
import HelpSheet from "../../lib/ui/HelpSheet";
import daily from "../../lib/daily/DailyPages.module.css";
import styles from "./Dibs.module.css";
import type { BackLink } from "../../lib/daily/useBackToDaily";

type Screen = { kind: "home"; message?: string } | { kind: "room"; code: string; name: string; movedBy?: string };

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
  const navigate = useNavigate();
  const openedFrom = useOpenedFrom();

  const [screen, setScreen] = useState<Screen>(() => {
    if (!CODE_PATTERN.test(linkedCode)) return { kind: "home" };
    // (Arriving from a room that switched to this game: as the same name, saying who switched.)
    if (arrived) return { kind: "room", code: linkedCode, name: arrived.name, movedBy: arrived.movedBy };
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
    <DibsShell banner={screen.kind === "home"} header={screen.kind !== "room"}>
      {screen.kind === "home" && (
        <div className={styles.cards}>
          <div className={styles.areaDaily}>
            <DailyCard />
          </div>
          <StatsCard className={styles.areaStats} />
          <div className={styles.areaFriends}>
            <FriendsCard
              game="dibs"
              titleClass={styles.cardTitle}
              key={screen.message ?? "home"}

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
            {logo && (
              <h1 className={styles.title}>
                Dib<span>s</span>
              </h1>
            )}
            <p className={styles.tagline}>Call dibs on words before your friends do.</p>
          </header>
        )}
        {children}
      </div>
      {help && (
        <HelpSheet onClose={() => setHelp(false)}>
          <li>
            Drag across touching letters to make words of <strong>{MIN_WORD} or more</strong>. Longer words score more.
          </li>
          <li>
            Each grid has a theme. <strong>Theme words score double</strong>.
          </li>
          <li>
            Each grid also has a best word, worth <strong>{HIDDEN_POINTS}</strong>.
          </li>
          <li>
            <strong>With friends</strong>: the first to find a word gets it. In Share, everyone who finds it scores.
          </li>
        </HelpSheet>
      )}
    </div>
  );
}
