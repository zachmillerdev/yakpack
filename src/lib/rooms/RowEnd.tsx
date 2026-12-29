// The end of each player's row in a lobby, the same in every game: whether they're ready, whether they're a friend, and the
// host's ✗ to remove them. Each has its own column, empty in a row it isn't for, so they line up.
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { AddFriendIcon, FriendIcon, RequestSentIcon } from "../friends/icons";
import type { FriendState, RoomFriendAction } from "../friends/types";
import type { LobbyFriends } from "../friends/useRoomFriends";
import Confirm from "../ui/Confirm";
import { SETTLE_MS } from "../useTapGuard";
import ui from "../ui/ui.module.css";
import type { ReadyCheck } from "./protocol";
import { ReadyMark } from "./Ready";
import styles from "./RowEnd.module.css";

export interface RowEndProps {
  player: { id: string; name: string };
  you: string | null;
  isHost: boolean;
  ready: ReadyCheck | null;
  /** From useRoomFriends. */
  friends: LobbyFriends;
  /** Remove them from the room (a "kick" message). */
  onRemove: (playerId: string) => void;
}

export default function RowEnd({ player, you, isHost, ready, friends, onRemove }: RowEndProps) {
  const [asking, setAsking] = useState(false);
  const other = player.id !== you;
  const state = other ? friends.states[player.id] : undefined;
  return (
    <span className={styles.end}>
      <span className={styles.cell}>
        <ReadyMark check={ready} id={player.id} />
      </span>
      <span className={styles.cell}>
        {state && <Friend name={player.name} state={state} act={(action) => friends.act(player.id, action)} />}
      </span>
      {isHost && (
        <span className={styles.cell}>
          {other && (
            <button
              className={`${ui.btn} ${styles.icon} ${styles.remove}`}
              type="button"
              aria-label={`Remove ${player.name}`}
              onClick={() => setAsking(true)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          )}
        </span>
      )}
      {asking && (
        <Confirm
          title={`Remove ${player.name} from the room?`}
          action="Remove"
          onConfirm={() => onRemove(player.id)}
          onClose={() => setAsking(false)}
        >
          They can come back with the room code.
        </Confirm>
      )}
    </span>
  );
}

const LABEL: Record<FriendState, (name: string) => string> = {
  none: (name) => `Send ${name} a friend request`,
  sent: (name) => `Friend request sent to ${name}`,
  got: (name) => `${name} sent you a friend request`,
  friends: (name) => `${name} is your friend`,
};

/** What someone is to you. Tap to ask them; once either of you has, a small pop-up to answer or cancel. */
function Friend({ name, state, act }: { name: string; state: FriendState; act: (action: RoomFriendAction) => Promise<boolean> }) {
  // Which pop-up is open: it closes when things change under it (they cancel their request, say).
  const [open, setOpen] = useState<FriendState | "failed" | null>(null);
  const [was, setWas] = useState(state);
  if (was !== state) {
    setWas(state);
    if (open !== "failed") setOpen(null);
  }
  const button = useRef<HTMLButtonElement>(null);
  const image = useRef<HTMLSpanElement>(null);
  const askedAt = useRef(-SETTLE_MS);
  // Accepting turns the button into a picture: the keyboard stays on it.
  const keep = useRef(false);
  useEffect(() => {
    if (state === "friends" && keep.current) image.current?.focus();
    keep.current = false;
  }, [state]);
  const label = LABEL[state](name);
  if (state === "friends")
    return (
      <span ref={image} className={`${styles.icon} ${styles.friend}`} role="img" aria-label={label} tabIndex={-1}>
        <FriendIcon />
      </span>
    );
  const run = async (action: RoomFriendAction) => {
    if (action === "send") askedAt.current = performance.now();
    else button.current?.focus();
    keep.current = action === "accept";
    setOpen(null);
    if (!(await act(action))) setOpen("failed");
  };
  const answers: [RoomFriendAction, string][] =
    state === "got"
      ? [
          ["accept", "Accept"],
          ["decline", "Decline"],
        ]
      : [["cancel", "Cancel request"]];
  return (
    <>
      <button
        ref={button}
        className={`${ui.btn} ${styles.icon} ${state === "none" ? "" : styles[state]}`}
        type="button"
        aria-label={label}
        aria-expanded={state === "none" ? undefined : open === state}
        onClick={() => {
          // (Not the second half of a double tap, which would open the pop-up to cancel.)
          if (state === "sent" && performance.now() - askedAt.current < SETTLE_MS) return;
          if (state === "none") void run("send");
          else setOpen(open === state ? null : state);
        }}
      >
        {state === "sent" ? <RequestSentIcon /> : <AddFriendIcon />}
      </button>
      {(open === "failed" || (open && open === state)) && (
        <Popup at={button} onClose={() => setOpen(null)}>
          {open === "failed" ? (
            <p role="alert">That didn't go through. Try again.</p>
          ) : (
            <>
              <p>{state === "got" ? label : "Friend request sent"}</p>
              <div>
                {answers.map(([action, text]) => (
                  <button
                    key={action}
                    className={`${ui.btn} ${action === "accept" ? ui.primary : ""}`}
                    type="button"
                    onClick={() => void run(action)}
                  >
                    {text}
                  </button>
                ))}
              </div>
            </>
          )}
        </Popup>
      )}
    </>
  );
}

/** A small box under the button it's `at`, wherever that moves. Goes on a tap elsewhere, Escape, or once the page scrolls or changes size. */
function Popup({ at, onClose, children }: { at: RefObject<HTMLButtonElement | null>; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const el = box.current;
    const button = at.current;
    if (!el || !button) return;
    // Over everything, and not faded with the row of someone who's away. (Browsers without it draw it in place.)
    el.showPopover?.();
    const onDown = (e: PointerEvent) => {
      if (!el.contains(e.target as Node) && !button.contains(e.target as Node)) close.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close.current();
      button.focus();
    };
    const onScroll = () => close.current();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll);
    window.addEventListener("resize", onScroll);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [at]);
  // After every update: someone above may have left.
  useEffect(() => {
    const el = box.current;
    const r = at.current?.getBoundingClientRect();
    if (!el || !r) return;
    const below = r.bottom + 8 + el.offsetHeight < window.innerHeight;
    el.style.top = `${below ? r.bottom + 8 : r.top - 8 - el.offsetHeight}px`;
    const { clientWidth } = document.documentElement;
    el.style.right = `${Math.min(clientWidth - r.right, clientWidth - el.offsetWidth - 8)}px`;
  });
  return (
    <div ref={box} className={styles.popup} popover="manual">
      {children}
    </div>
  );
}
