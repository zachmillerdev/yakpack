import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import type { Me } from "../lib/apiTypes";
import { ensureSession } from "../lib/session";
import { isTvBrowser } from "../lib/tvBrowser";
import styles from "./AccountButton.module.css";

/**
 * Sign in with Google, in the corner of the Yak Pack page (see worker/auth.ts). Signed out: a "Sign in" button that goes
 * to Google and comes back here. Signed in: your initial, with a menu (who you're signed in as, and sign out). Not
 * offered on a TV's browser: a TV only shows rooms (see /tv), and signing in with a remote is no fun.
 */
export default function AccountButton() {
  const [me, setMe] = useState<Me | null>(null);
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const { pathname, search } = useLocation();
  const params = new URLSearchParams(search);
  const failed = params.get("signin") === "failed";
  params.delete("signin");
  const here = `${pathname}${params.size ? `?${params}` : ""}`;

  useEffect(() => {
    let cancelled = false;
    void ensureSession().then((m) => !cancelled && setMe(m));
    return () => {
      cancelled = true;
    };
  }, []);

  // Close the menu on a click elsewhere, or Escape.
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!menu.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Nothing until we know, so the button doesn't flash from one to the other.
  if (!me) return null;

  if (!me.account) {
    if (isTvBrowser()) return null;
    return (
      <div className={styles.account}>
        <a className={styles.signIn} href={`/api/auth/google?return=${encodeURIComponent(here)}`}>
          Sign in
        </a>
        {failed && (
          <p className={styles.failed} role="alert">
            Sign-in didn't work. Try again.
          </p>
        )}
      </div>
    );
  }

  const { name, email } = me.account;
  const initial = (name || email || "?").trim().charAt(0).toUpperCase();
  const signOut = async () => {
    await fetch("/api/auth/signout", { method: "POST" }).catch(() => {});
    window.location.reload();
  };

  return (
    <div className={styles.account} ref={menu}>
      <button
        className={styles.avatar}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account: ${name ?? email ?? "signed in"}`}
        onClick={() => setOpen(!open)}
      >
        {initial}
      </button>
      {open && (
        <div className={styles.menu} role="menu">
          <div className={styles.who}>
            {name && <b>{name}</b>}
            {email && <span>{email}</span>}
          </div>
          <button className={styles.item} role="menuitem" type="button" onClick={signOut}>
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
