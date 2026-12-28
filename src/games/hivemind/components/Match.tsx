// Matching, for the host: each answer's a tile with who gave it and their bets. Drag one onto another to match them, and back
// out to undo it. Tapping one and then the other does the same (and is how it works from a keyboard).
import { type CSSProperties, type PointerEvent as Press, useEffect, useRef, useState } from "react";
import styles from "../Hivemind.module.css";
import { Bet, type Group, useSettled } from "./roomParts";

/** A press that moves less than this is a tap. */
const DRAG_PX = 6;
/** Dragging this close to the top or bottom (where the Next bar is) scrolls the page. */
const EDGE_PX = { top: 60, bottom: 130 };
/** Where a tile dropped here goes: on its own. */
const ALONE = "alone";

interface Props {
  groups: Group[];
  you: string;
  /** Put an answer with a group, or on its own. */
  onMatch: (home: string, group: string | null) => void;
}

interface Drag {
  home: string;
  x: number;
  y: number;
  /** The group it would land on. */
  over: string | null;
}

export function Match({ groups, you, onMatch }: Props) {
  const [picked, setPicked] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const settled = useSettled();
  const stop = useRef<(() => void) | null>(null);
  /** The click that ends a drag isn't a tap. */
  const dragged = useRef(false);
  useEffect(() => () => stop.current?.(), []);

  const groupOf = (home: string) => groups.find((g) => g.answers.some((a) => a.home === home));
  const active = drag?.home ?? picked;
  const from = active ? groupOf(active) : undefined;
  const canLeave = !!from && from.answers.length > 1;

  const drop = (home: string, over: string | null, left: boolean) => {
    const own = groupOf(home);
    setPicked(null);
    if (over && over !== ALONE) {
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
      {groups.flatMap((g) => g.answers).length > 1 && <p className={styles.goal}>Drag answers that match together.</p>}
      <ul className={styles.tiles}>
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
        {canLeave && (
          <li data-group={ALONE} className={`${styles.alone} ${drag?.over === ALONE ? styles.over : ""}`}>
            <button type="button" onClick={() => picked && drop(picked, null, true)}>
              On its own
            </button>
          </li>
        )}
      </ul>
    </>
  );
}
