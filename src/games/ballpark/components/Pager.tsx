import { useState } from "react";
import ui from "./ui.module.css";
import styles from "./Pager.module.css";

/** Rows per page in the long lists (Your games, Old pies). */
export const PAGE_SIZE = 10;

/**
 * One page of `items` at a time. Going back to page 1 whenever `resetKey` changes (a new filter, say), and whenever
 * the list shrinks below the current page.
 */
export function usePaged<T>(items: T[], resetKey: unknown = null, size = PAGE_SIZE) {
  const [page, setPage] = useState(0);
  // A new resetKey: back to page 1, straight away (set during render, so there's no extra render with the old page).
  const [key, setKey] = useState(resetKey);
  if (key !== resetKey) {
    setKey(resetKey);
    setPage(0);
  }
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(page, pages - 1);
  return { page: current, pages, setPage, items: items.slice(current * size, current * size + size) };
}

/** "← Newer · Page 2 of 5 · Older →" under a list. Nothing when everything fits on one page. */
export default function Pager({ page, pages, setPage }: { page: number; pages: number; setPage: (page: number) => void }) {
  if (pages <= 1) return null;
  const go = (to: number) => setPage(to);
  return (
    <nav className={styles.pager} aria-label="Pages">
      <button className={`${ui.btn} ${styles.btn}`} type="button" disabled={page === 0} onClick={() => go(page - 1)}>
        ← Newer
      </button>
      <span className={styles.where} aria-live="polite">
        Page {page + 1} of {pages}
      </span>
      <button className={`${ui.btn} ${styles.btn}`} type="button" disabled={page >= pages - 1} onClick={() => go(page + 1)}>
        Older →
      </button>
    </nav>
  );
}
