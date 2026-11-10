import type { ReactNode } from "react";
import styles from "./Sheet.module.css";

/** The ruled "exam paper" card that holds the current puzzle. */
export default function Sheet({ children }: { children: ReactNode }) {
  return <main className={styles.sheet}>{children}</main>;
}
