import type { PointerEventHandler, ReactNode } from "react";
import ui from "./ui.module.css";

/**
 * A button that sends something to the server (a guess, a bid). While `busy` (waiting on the server), it can't be
 * pressed again, and after a moment a spinner takes the label's place (see .lateBusy).
 */
export default function BusyButton({
  busy = false,
  className = `${ui.btn} ${ui.primary}`,
  type = "submit",
  onClick,
  onPointerUp,
  disabled = false,
  autoFocus,
  keepFocus = false,
  settling = false,
  children,
}: {
  busy?: boolean;
  className?: string;
  type?: "submit" | "button";
  onClick?: () => void;
  /** With useTap's props. */
  onPointerUp?: PointerEventHandler<HTMLButtonElement>;
  disabled?: boolean;
  autoFocus?: boolean;
  /** Leave the focus where it is (the text box, so a phone's keyboard stays open for the next guess). */
  keepFocus?: boolean;
  /** Not taking taps just yet (NextBar.tsx): it looks and focuses as usual. */
  settling?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      className={`${className} ${ui.lateBusy}`}
      type={type}
      disabled={busy || disabled}
      autoFocus={autoFocus}
      aria-busy={busy || undefined}
      aria-disabled={settling || undefined}
      onClick={onClick}
      onPointerUp={onPointerUp}
      onMouseDown={keepFocus ? (e) => e.preventDefault() : undefined}
    >
      <span className={ui.lateBusyLabel}>{children}</span>
      {busy && (
        <span className={ui.lateBusySpin} aria-hidden="true">
          <span className={ui.spinner} />
        </span>
      )}
    </button>
  );
}
