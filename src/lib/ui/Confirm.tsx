import { useEffect, useRef } from "react";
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
  useEffect(() => box.current?.showModal(), []);
  return (
    <dialog
      ref={box}
      className={styles.box}
      aria-labelledby="confirm-title"
      onClose={onClose}
      // (On the dialog itself: the page behind it.)
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={styles.inside}>
        <h2 id="confirm-title">{title}</h2>
        <p>{children}</p>
        <div className={styles.buttons}>
          <button type="button" autoFocus onClick={onClose}>
            Cancel
          </button>
          <button
            className={styles.yes}
            type="button"
            onClick={() => {
              onClose();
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
