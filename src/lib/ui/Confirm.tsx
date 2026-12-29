import { useEffect, useRef } from "react";
import { SETTLE_MS } from "../useTapGuard";
import styles from "./Confirm.module.css";

interface Props {
  title: string;
  /** What to know before saying yes. */
  children: string;
  /** What the red button says and does. */
  action: string;
  onConfirm: () => void;
  onClose: () => void;
}

/** Asks before something that's easy to tap by accident: a sheet from the bottom of a phone, a box in the middle of wider screens. */
export default function Confirm({ title, children, action, onConfirm, onClose }: Props) {
  const box = useRef<HTMLDialogElement>(null);
  const openedAt = useRef(0);
  useEffect(() => {
    box.current?.showModal();
    openedAt.current = performance.now();
  }, []);
  // (Closing it, not just taking it away, puts the keyboard back where it was.)
  const close = () => box.current?.close();
  return (
    <dialog
      ref={box}
      className={styles.box}
      aria-labelledby="confirm-title"
      onClose={onClose}
      // (On the dialog itself: the page behind it. Not the second half of a double tap on what opened it.)
      onClick={(e) => e.target === e.currentTarget && performance.now() - openedAt.current > SETTLE_MS && close()}
    >
      <div className={styles.inside}>
        <h2 id="confirm-title">{title}</h2>
        <p>{children}</p>
        <div className={styles.buttons}>
          <button type="button" autoFocus onClick={close}>
            Cancel
          </button>
          <button
            className={styles.yes}
            type="button"
            onClick={() => {
              close();
              onConfirm();
            }}
          >
            {action}
          </button>
        </div>
      </div>
    </dialog>
  );
}
