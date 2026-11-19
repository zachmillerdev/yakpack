import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { findPath, neighbours } from "../solver";
import { play } from "../../../lib/sound";
import styles from "../Dibs.module.css";

/** How a word went, for the tiles' flash: a new word, a new theme word (or the best word), not one, or one already found. */
export type Verdict = "good" | "theme" | "bad" | "old";

interface Props {
  letters: string;
  size: number;
  /** A word was traced or typed (lowercase). Returns how it went, so the tiles can flash. */
  onWord?: (word: string) => Verdict;
  /** The word being traced or typed, as it changes. */
  onCurrent?: (word: string) => void;
  /** Just showing the letters (results pages): no tracing. */
  still?: boolean;
  /** A word to show traced through the grid (results: the hidden word): its tiles, in order, amber and numbered. */
  /** `glow`: a gold ring around the traced tiles (a theme word, in the reveal). */
  trace?: { word: string; path: number[]; color?: string; numbers?: boolean; glow?: boolean };
  className?: string;
}

/**
 * The letter grid. Trace a word by dragging across neighbouring tiles (diagonals too), or tap tiles one at a time and
 * tap the last one again to send it. On a keyboard, just type: the word lights up in the grid, and Enter sends it.
 */
export default function Grid({ letters, size, onWord, onCurrent, still = false, trace, className = "" }: Props) {
  const near = useMemo(() => neighbours(size), [size]);
  const box = useRef<HTMLDivElement>(null);
  const [path, setPathState] = useState<number[]>([]);
  const [typed, setTypedState] = useState("");
  const [flash, setFlash] = useState<{ cells: number[]; verdict: Verdict } | null>(null);
  const drag = useRef<{ active: boolean; startLength: number; tapping: boolean }>({ active: false, startLength: 0, tapping: false });
  // The path, also kept in a ref so pointer events (which can come faster than renders) see the latest.
  const pathRef = useRef<number[]>([]);
  const setPath = useCallback((next: number[]) => {
    // A knock for each letter added (or a new word started), a step higher each time. Not when backing up.
    const prev = pathRef.current;
    if (next.length && (next.length > prev.length || next[0] !== prev[0])) play("letter", { step: next.length - 1 });
    pathRef.current = next;
    setPathState(next);
  }, []);
  const typedRef = useRef("");
  const setTyped = useCallback((next: string) => {
    if (next.length > typedRef.current.length) play("letter", { step: next.length - 1 });
    typedRef.current = next;
    setTypedState(next);
  }, []);

  const word = (cells: number[]) =>
    cells
      .map((c) => letters[c])
      .join("")
      .toLowerCase();
  const typedPath = typed ? findPath(letters, typed) : null;
  // Not taking words (time's up, or just showing the letters): nothing traced shows.
  const shown = !onWord ? [] : typed ? (typedPath ?? []) : path;

  useEffect(() => onCurrent?.(typed || word(path)), [typed, path]); // oxlint-disable-line react-hooks/exhaustive-deps

  const send = useCallback(
    (cells: number[], text: string) => {
      setPath([]);
      setTyped("");
      drag.current.tapping = false;
      if (text.length < 1 || !onWord) return;
      const verdict = onWord(text);
      setFlash({ cells, verdict });
    },
    [onWord, setPath, setTyped],
  );

  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => setFlash(null), 350);
    return () => clearTimeout(id);
  }, [flash]);

  /** The tile under a point, if it's near the tile's middle (so a diagonal doesn't clip a neighbour). */
  const tileAt = (x: number, y: number, loose = false): number | null => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return null;
    const cell = rect.width / size;
    const col = Math.floor((x - rect.left) / cell);
    const row = Math.floor((y - rect.top) / cell);
    if (col < 0 || row < 0 || col >= size || row >= size) return null;
    const dx = (x - rect.left) / cell - col - 0.5;
    const dy = (y - rect.top) / cell - row - 0.5;
    if (!loose && Math.hypot(dx, dy) > 0.38) return null;
    return row * size + col;
  };

  const down = (e: React.PointerEvent) => {
    if (still || !onWord) return;
    const tile = tileAt(e.clientX, e.clientY, true);
    if (tile == null) return;
    e.preventDefault();
    box.current?.setPointerCapture?.(e.pointerId);
    setTyped("");
    const current = pathRef.current;
    const last = current.at(-1);
    let next: number[];
    if (drag.current.tapping && last != null) {
      if (tile === last) {
        send(current, word(current));
        return;
      }
      next = near[last].includes(tile) && !current.includes(tile) ? [...current, tile] : [tile];
    } else {
      next = [tile];
    }
    setPath(next);
    drag.current = { active: true, startLength: next.length, tapping: drag.current.tapping };
  };

  const move = (e: React.PointerEvent) => {
    if (!drag.current.active) return;
    const tile = tileAt(e.clientX, e.clientY);
    if (tile == null) return;
    const current = pathRef.current;
    const last = current.at(-1);
    if (last == null || tile === last) return;
    // Back onto the tile before: undo the last step.
    if (current.length > 1 && tile === current.at(-2)) setPath(current.slice(0, -1));
    else if (near[last].includes(tile) && !current.includes(tile)) setPath([...current, tile]);
  };

  const up = () => {
    if (!drag.current.active) return;
    drag.current.active = false;
    const current = pathRef.current;
    if (current.length > drag.current.startLength) send(current, word(current));
    // A tap without dragging: keep building the word one tap at a time.
    else drag.current.tapping = true;
  };

  // Typing, on a keyboard.
  useEffect(() => {
    if (still || !onWord) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement | null)?.closest?.("input, textarea")) return;
      const t = typedRef.current;
      if (/^[a-z]$/i.test(e.key)) {
        setPath([]);
        drag.current.tapping = false;
        setTyped((t + e.key.toLowerCase()).slice(0, size * size));
      } else if (e.key === "Backspace") {
        setTyped(t.slice(0, -1));
      } else if (e.key === "Escape") {
        setTyped("");
        setPath([]);
      } else if (e.key === "Enter") {
        if (t) send(findPath(letters, t) ?? [], t);
        else if (pathRef.current.length) send(pathRef.current, word(pathRef.current));
      } else {
        return;
      }
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [still, onWord, letters, size, send]); // oxlint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      ref={box}
      className={`${styles.grid} ${size >= 6 ? styles.six : ""} ${still ? styles.still : ""} ${className}`}
      style={{ gridTemplateColumns: `repeat(${size}, 1fr)` }}
      role={still ? "img" : "grid"}
      aria-label={
        still ? `Letters: ${letters}${trace ? `, with ${trace.word.toUpperCase()} traced` : ""}` : "Letter grid. Trace or type a word."
      }
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      {[...letters].map((ch, i) => {
        const step = trace ? trace.path.indexOf(i) : -1;
        const state = step >= 0 ? styles.on : flash?.cells.includes(i) ? styles[flash.verdict] : shown.includes(i) ? styles.on : "";
        return (
          <div
            key={i}
            className={`${styles.tile} ${state}`}
            style={
              step >= 0 && trace?.color
                ? {
                    background: trace.color,
                    borderColor: trace.color,
                    // A white gap, then gold: it shows on every player's colour, gold-ish ones too.
                    boxShadow: trace.glow ? "0 0 0 2px #fff, 0 0 0 5px var(--gold-deep)" : undefined,
                    color: "#fff",
                    transition: "none",
                  }
                : undefined
            }
            aria-hidden={!still ? undefined : true}
          >
            {step >= 0 && trace?.numbers !== false && <i className={styles.step}>{step + 1}</i>}
            {ch}
          </div>
        );
      })}
    </div>
  );
}
