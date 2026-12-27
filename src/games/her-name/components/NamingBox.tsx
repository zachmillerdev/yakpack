import { useEffect, useRef, useState, type ReactNode } from "react";
import { TIERS } from "../settings";
import type { Woman, Women } from "../women";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../HerName.module.css";

/** A tier's badge: "🩷 +2", or "❤️‍🔥 +5 deep cut". */
export function TierBadge({ woman }: { woman: Woman }) {
  const t = TIERS[woman.tier];
  return (
    <span className={`${styles.badge} ${styles[`t${woman.tier}`]}`} title={t.label}>
      <span className={styles.heart}>{t.heart}</span> +{t.points}
      {woman.tier === 3 ? " deep cut" : ""}
    </span>
  );
}

/** "1776–1831", "b. 1990", or nothing. */
export function lifespan(w: Woman): string {
  if (w.born == null) return "";
  const year = (y: number) => (y < 0 ? `${-y} BC` : String(y));
  return w.died != null ? `${year(w.born)}–${year(w.died)}` : `b. ${year(w.born)}`;
}

/** A guess as the message repeats it: cut short if it's far longer than a name. */
const short = (typed: string) => (typed.length > 40 ? `${typed.slice(0, 40).trimEnd()}…` : typed);

interface Props {
  women: Women;
  /** Women already named (here, in this round or list). */
  named: Set<number>;
  /** Who counts: ranks in the round's category, or everyone (Name them all). */
  allowed?: Set<number>;
  onName: (woman: Woman) => void;
  /** A name that didn't count: one we don't know, or (`known`) someone who isn't in the category. */
  onReject?: (typed: string, known: boolean) => void;
  disabled?: boolean;
  /** The box's label, for screen readers. */
  label: string;
  children?: ReactNode;
}

/**
 * The name box: type a name, press Enter. A woman who counts is added (onName); otherwise a short note says why
 * (not on the list, not in this round's category, already named). Never suggests names.
 */
export default function NamingBox({ women, named, allowed, onName, onReject, disabled, label, children }: Props) {
  const [text, setText] = useState("");
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!disabled) input.current?.focus();
  }, [disabled]);

  const submit = () => {
    const typed = text.trim();
    if (!typed) return;
    const woman = women.find(typed);
    // A wrong guess stays in the box, to fix a typo or finish a name; one that counts (or already did) clears it.
    if (!woman) {
      onReject?.(typed, false);
      return setMessage({
        text: `No one on our list goes by “${short(typed)}”.${typed.includes(" ") ? "" : " Try her full name."}`,
        bad: true,
      });
    }
    if (allowed && !allowed.has(woman.rank) && !named.has(woman.id)) {
      onReject?.(typed, true);
      return setMessage({ text: `${woman.name} isn't on the list.`, bad: true });
    }
    if (named.has(woman.id)) setMessage({ text: `${woman.name} is already on your list 💕` });
    else {
      onName(woman);
      setMessage(null);
    }
    setText("");
  };

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label className={ui.srOnly} htmlFor="her-name-guess">
          {label}
        </label>
        <input
          ref={input}
          id="her-name-guess"
          // iPhones offer contacts above the keyboard even with autoComplete off, but not for a field named like a search box.
          name="search-guess"
          className={styles.guess}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type a name, then Enter"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="words"
          spellCheck={false}
          enterKeyHint="send"
          disabled={disabled}
        />
      </form>
      <p className={`${styles.message} ${message?.bad ? styles.bad : ""}`} role="status" aria-live="polite">
        {message?.text ?? children ?? " "}
      </p>
    </>
  );
}

/** Named women; with `fresh`, the first (newest) is highlighted. `renderBadge` says what each shows (points, or her number). */
export function NamedList({
  women,
  wide,
  fresh,
  renderBadge,
}: {
  women: Woman[];
  /** Up to four columns on a wide screen (one on a phone). */
  wide?: boolean;
  fresh?: boolean;
  renderBadge: (w: Woman, i: number) => ReactNode;
}) {
  return (
    <ul className={`${styles.names} ${wide ? styles.wide : ""}`}>
      {women.map((w, i) => (
        <li key={w.id} className={`${styles.name} ${fresh && i === 0 ? styles.fresh : ""}`}>
          <span>{w.name}</span>
          {renderBadge(w, i)}
        </li>
      ))}
    </ul>
  );
}
