import type { ReactNode } from "react";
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
  keepFocus = false,
  children,
}: {
  busy?: boolean;
  className?: string;
  type?: "submit" | "button";
  onClick?: () => void;
  /** Leave the focus where it is (the text box, so a phone's keyboard stays open for the next guess). */
  keepFocus?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      className={`${className} ${ui.lateBusy}`}
      type={type}
      disabled={busy}
      aria-busy={busy || undefined}
      onClick={onClick}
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
