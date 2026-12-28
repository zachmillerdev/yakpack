// The end of each player's row in a lobby, the same in every game: whether they're ready, whether they're a friend, and the
// host's ✗ to remove them. Each has its own column, empty in a row it isn't for, so they line up.
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { AddFriendIcon, FriendIcon, RequestSentIcon } from "../friends/icons";
import type { FriendState, RoomFriendAction } from "../friends/types";
import type { LobbyFriends } from "../friends/useRoomFriends";
import Confirm from "../ui/Confirm";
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
  const button = useRef<HTMLButtonElement>(null);
  const label = LABEL[state](name);
  if (state === "friends")
    return (
      <span className={`${styles.icon} ${styles.friend}`} role="img" aria-label={label}>
        <FriendIcon />
      </span>
    );
  const run = async (action: RoomFriendAction) => {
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
        onClick={() => (state === "none" ? void run("send") : setOpen(open ? null : state))}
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

/** A small box under the button it's `at`. Goes on a tap elsewhere, Escape, or once the page moves under it. */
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
    const r = button.getBoundingClientRect();
    const below = r.bottom + 8 + el.offsetHeight < window.innerHeight;
    el.style.top = `${below ? r.bottom + 8 : r.top - 8 - el.offsetHeight}px`;
    el.style.right = `${document.documentElement.clientWidth - r.right}px`;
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
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
    };
  }, [at]);
  return (
    <div ref={box} className={styles.popup} popover="manual">
      {children}
    </div>
  );
}
