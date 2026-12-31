import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { focusOnLoad } from "../../../lib/focusOnLoad";
import { answersIn, searchAnswers } from "../lib/answers";
import { TIERS } from "../settings";
import type { Woman, Women } from "../women";
import game from "../HerName.module.css";
import styles from "./AllAnswers.module.css";

interface Props {
  women: Women;
  category: string;
  title: string;
  /** Who you named, picked out in the list. */
  answer: Woman | null;
}

/** "All 309 answers →" on a round of the results: opens everyone who counted, by points, with a search. */
export default function AllAnswers(props: Props) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => {
    setOpen(false);
    button.current?.focus({ preventScroll: true });
  }, []);
  const total = props.women.categories.get(props.category)?.length ?? 0;
  if (!total) return null;
  return (
    <>
      <button ref={button} type="button" className={styles.open} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        All {total.toLocaleString()} answers →
      </button>
      {open && <Sheet {...props} total={total} onClose={close} />}
    </>
  );
}

/** Slides up on a phone, a dialog on wider screens. The search and a button for each level stay on top; the names scroll. */
function Sheet({ women, category, title, answer, total, onClose }: Props & { total: number; onClose: () => void }) {
  const [typed, setTyped] = useState("");
  // The box keeps up with typing, and the list (up to 26,000 names) follows.
  const query = useDeferredValue(typed);
  const groups = useMemo(() => answersIn(women, category), [women, category]);
  const found = useMemo(() => searchAnswers(women, groups, query), [women, groups, query]);
  const none = !found.some((g) => g.length);
  const scroller = useRef<HTMLDivElement>(null);
  const levels = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    // The page behind stays still.
    const before = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = before;
    };
  }, [onClose]);
  // A new search starts from the top.
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
  }, [query]);

  // A few frames running: names are drawn only once they're near, which moves the level a little.
  const goTo = (level: number, frames = 6) => {
    const el = levels.current[level];
    if (!el || !scroller.current) return;
    scroller.current.scrollTop = el.offsetTop;
    if (frames) requestAnimationFrame(() => goTo(level, frames - 1));
  };

  return (
    <div className={styles.back} onClick={onClose}>
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby="answers-title" onClick={(e) => e.stopPropagation()}>
        <div className={styles.top}>
          <div className={styles.head}>
            <h2 id="answers-title">{title}</h2>
            <button type="button" className={styles.close} aria-label="Close" onClick={onClose}>
              ✕
            </button>
          </div>
          <input
            className={`${game.guess} ${styles.search}`}
            type="search"
            name="search-answers"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={`Search ${total.toLocaleString()} answers`}
            aria-label="Search the answers"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            autoFocus={focusOnLoad()}
          />
          <div className={styles.jumps}>
            {TIERS.map((t, i) => (
              <button
                key={t.label}
                type="button"
                disabled={!found[i].length}
                className={`${game.badge} ${game[`t${i}`]}`}
                aria-label={`Go to ${t.points} points`}
                onClick={() => goTo(i)}
              >
                <span className={game.heart}>{t.heart}</span> +{t.points}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.names} ref={scroller} tabIndex={0} role="group" aria-label="Answers">
          {none && <p className={styles.none}>No answer by that name.</p>}
          {found.map(
            (g, i) =>
              g.length > 0 && (
                <div
                  key={TIERS[i].label}
                  ref={(el) => {
                    levels.current[i] = el;
                  }}
                >
                  <h3 className={styles.level}>
                    <span className={`${game.badge} ${game[`t${i}`]}`}>
                      <span className={game.heart}>{TIERS[i].heart}</span> +{TIERS[i].points}
                    </span>
                    <small>{g.length.toLocaleString()}</small>
                  </h3>
                  <Names women={g} you={answer} />
                </div>
              ),
          )}
        </div>
      </div>
    </div>
  );
}

/** Names a list block holds. The browser draws a block only when it's near the screen, so thousands open at once. */
const BLOCK = 60;

function Names({ women, you }: { women: Woman[]; you: Woman | null }) {
  const blocks: Woman[][] = [];
  for (let i = 0; i < women.length; i += BLOCK) blocks.push(women.slice(i, i + BLOCK));
  return blocks.map((b) => (
    <ul key={b[0].id} className={styles.block} style={{ "--n": b.length } as CSSProperties}>
      {b.map((w) => (
        <li key={w.id} className={w === you ? styles.you : undefined}>
          {w.name}
        </li>
      ))}
    </ul>
  ));
}
