// Matching, for the host: each answer's a tile with who gave it and their bets. Drag one onto another to match them, and back
// out to undo it, or onto "Doesn't count". On a phone you hold it first, so a swipe still scrolls. Tapping one and then the
// other does the same (and is how it works from a keyboard).
import { type CSSProperties, type PointerEvent as Press, useEffect, useRef, useState } from "react";
import styles from "../Hivemind.module.css";
import { Bet, type Group } from "./roomParts";
import { useSettled } from "../../../lib/rooms/NextBar";

/** A press that moves less than this is a tap. */
const DRAG_PX = 6;
/** A finger that moves this far before HOLD_MS is scrolling the page, not dragging a tile. */
const SCROLL_PX = 10;
const HOLD_MS = 180;
/** Dragging this close to the top or bottom (where the Next bar is) scrolls the page. */
const EDGE_PX = { top: 60, bottom: 130 };
/** Where a tile dropped here goes: on its own, out of the round, or back in it. */
const ALONE = "alone";
const OUT = "out";
const BACK = "back";

const HINT = window.matchMedia("(pointer: coarse)").matches
  ? "Same answer? Hold and drag it, or tap both."
  : "Same answer? Drag one onto the other, or click both.";

interface Props {
  groups: Group[];
  you: string;
  /** Put an answer with a group, or on its own. */
  onMatch: (home: string, group: string | null) => void;
  /** Whether an answer counts at all. */
  onCount: (home: string, counts: boolean) => void;
}

interface Drag {
  home: string;
  x: number;
  y: number;
  /** The group it would land on. */
  over: string | null;
}

export function Match({ groups, you, onMatch, onCount }: Props) {
  const [picked, setPicked] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const settled = useSettled();
  const stop = useRef<(() => void) | null>(null);
  /** The click that ends a drag isn't a tap. */
  const dragged = useRef(false);
  /** A tile's been picked up, so the finger on it doesn't scroll the page. */
  const holding = useRef(false);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const keep = (e: Event) => holding.current && e.preventDefault();
    const tiles = list.current!;
    // (Not React's: its touchmove can't stop the page scrolling.)
    tiles.addEventListener("touchmove", keep, { passive: false });
    tiles.addEventListener("contextmenu", keep);
    return () => {
      tiles.removeEventListener("touchmove", keep);
      tiles.removeEventListener("contextmenu", keep);
      stop.current?.();
    };
  }, []);

  const groupOf = (home: string) => groups.find((g) => g.answers.some((a) => a.home === home));
  const active = drag?.home ?? picked;
  const from = active ? groupOf(active) : undefined;
  /** What else it can be dropped on. */
  const places = [
    from && from.answers.length > 1 && ([ALONE, "On its own"] as const),
    from && (from.out ? ([BACK, "Counts"] as const) : ([OUT, "Doesn't count"] as const)),
  ].filter((p) => !!p);

  const drop = (home: string, over: string | null, left: boolean) => {
    const own = groupOf(home);
    setPicked(null);
    if (over === OUT || over === BACK) onCount(home, over === BACK);
    else if (over && over !== ALONE) {
      if (over !== own?.id) onMatch(home, over);
    } else if (left && own && own.answers.length > 1) onMatch(home, null);
  };
  // The drag's listeners outlive a render, so they go through this for the latest groups.
  const latest = useRef(drop);
  useEffect(() => {
    latest.current = drop;
  });

  const press = (e: Press, home: string) => {
    if (e.button !== 0 || !e.isPrimary || stop.current) return;
    const { pointerId } = e;
    const start = { x: e.clientX, y: e.clientY, scroll: window.scrollY };
    const bottom = document.documentElement.scrollHeight - window.innerHeight;
    const at = { x: start.x, y: start.y };
    const touch = e.pointerType === "touch";
    const hold = setTimeout(() => {
      if (!touch) return;
      holding.current = true;
      setDrag({ home, x: 0, y: 0, over: null });
    }, HOLD_MS);
    let moving = false;
    let over: string | null = null;
    let frame = 0;
    dragged.current = false;

    const show = () => {
      over = document.elementFromPoint(at.x, at.y)?.closest<HTMLElement>("[data-group]")?.dataset.group ?? null;
      setDrag({ home, x: at.x - start.x, y: at.y - start.y + window.scrollY - start.scroll, over });
    };
    const scroll = () => {
      const up = at.y < Math.min(EDGE_PX.top, start.y);
      const down = at.y > Math.max(window.innerHeight - EDGE_PX.bottom, start.y);
      const by = up ? -8 : down ? 8 : 0;
      if (by && (by < 0 || window.scrollY < bottom)) {
        window.scrollBy({ top: by, behavior: "instant" });
        show();
      }
      frame = requestAnimationFrame(scroll);
    };
    const onMove = (m: PointerEvent) => {
      if (m.pointerId !== pointerId) return;
      at.x = m.clientX;
      at.y = m.clientY;
      if (touch && !holding.current) {
        if (Math.hypot(at.x - start.x, at.y - start.y) >= SCROLL_PX) stop.current?.();
        return;
      }
      if (!moving) {
        if (Math.hypot(at.x - start.x, at.y - start.y) < DRAG_PX) return;
        moving = dragged.current = true;
        setPicked(null);
        frame = requestAnimationFrame(scroll);
      }
      show();
    };
    const end = (u: PointerEvent) => {
      if (u.pointerId !== pointerId) return;
      stop.current?.();
      if (!moving) return;
      setTimeout(() => (dragged.current = false));
      if (u.type === "pointerup") latest.current(home, over, true);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    stop.current = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      cancelAnimationFrame(frame);
      clearTimeout(hold);
      holding.current = false;
      stop.current = null;
      setDrag(null);
    };
  };

  const tap = (home: string) => {
    if (dragged.current || !settled) return;
    const own = groupOf(home);
    if (!picked || own === from) setPicked(picked === home ? null : home);
    else drop(picked, own!.id, false);
  };

  const moved = (home: string): CSSProperties | undefined => (drag?.home === home ? { translate: `${drag.x}px ${drag.y}px` } : undefined);

  return (
    <>
      {groups.flatMap((g) => g.answers).length > 1 && <p className={styles.goal}>{HINT}</p>}
      <ul className={styles.tiles} ref={list}>
        {groups.map((g) => {
          const joined = g.answers.length > 1;
          const target = active !== null && g !== from;
          return (
            <li
              key={g.id}
              data-group={g.id}
              style={{ "--n": g.answers.length, ...(!joined && moved(g.id)) } as CSSProperties}
              className={[
                styles.tile,
                joined && styles.joined,
                g.out && styles.out,
                groups.length === 1 && g.times > 1 && styles.everyone,
                !joined && drag?.home === g.id && styles.held,
                !joined && picked === g.id && styles.picked,
                target && drag?.over === g.id && styles.over,
                target && picked && styles.open,
              ]
                .filter(Boolean)
                .join(" ")}
            >
              {g.times > 1 && <b className={styles.times}>×{g.times}</b>}
              {g.answers.map((a) => (
                <button
                  key={a.home}
                  type="button"
                  aria-pressed={picked === a.home}
                  aria-disabled={!settled}
                  className={[styles.said, joined && drag?.home === a.home && styles.held, joined && picked === a.home && styles.picked]
                    .filter(Boolean)
                    .join(" ")}
                  style={joined ? moved(a.home) : undefined}
                  onPointerDown={(e) => press(e, a.home)}
                  onClick={() => tap(a.home)}
                >
                  <span className={styles.saidText}>{a.text}</span>
                  <span className={styles.saidBy}>
                    {a.players.map((p) => (
                      <Bet key={p.id} player={p} you={you} />
                    ))}
                  </span>
                </button>
              ))}
            </li>
          );
        })}
        {places.map(([id, label]) => (
          <li key={id} data-group={id} className={`${styles.dropZone} ${drag?.over === id ? styles.over : ""}`}>
            <button type="button" onClick={() => picked && drop(picked, id, true)}>
              {label}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
