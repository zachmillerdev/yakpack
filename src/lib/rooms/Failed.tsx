import { useEffect, useState } from "react";
import styles from "./Failed.module.css";

const SHOW_MS = 4000;

/** Says that something you tapped didn't go through (the screen has already gone back to how it was). In every room. */
export default function Failed({ failed }: { failed: { message: string; at: number } | null }) {
  const [gone, setGone] = useState<number | null>(null);
  const at = failed?.at ?? null;
  useEffect(() => {
    if (at == null) return;
    const id = setTimeout(() => setGone(at), SHOW_MS);
    return () => clearTimeout(id);
  }, [at]);
  if (!failed || gone === at) return null;
  return (
    <p key={at} className={styles.failed} role="alert">
      {failed.message}
    </p>
  );
}
