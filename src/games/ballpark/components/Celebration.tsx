import { useEffect, useRef, useState } from "react";
import { play } from "../../../lib/sound";
import styles from "./Celebration.module.css";

const COLORS = ["#ffb935", "#63d98f", "#f1f5ee", "#ff7a66", "#7fc4ff"];
const DURATION_MS = 2200;

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  spin: number;
  angle: number;
  color: string;
}

/**
 * A perfect score, once the ball has cleared the fence: "Home run!" pops up and confetti bursts from the bottom of the
 * screen, to a cheering crowd and the ballpark organ (the "homeRun" sound is timed to this: see src/lib/sound/effects.ts).
 * With reduced motion turned on, only the banner shows, without movement.
 */
export default function Celebration() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(true);
  const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    play("homeRun");
    const hide = setTimeout(() => setVisible(false), DURATION_MS + 400);
    if (reduce) return () => clearTimeout(hide);

    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return () => clearTimeout(hide);

    const dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth;
    const h = window.innerHeight;
    el.width = w * dpr;
    el.height = h * dpr;
    ctx.scale(dpr, dpr);

    // Two bursts, from the bottom left and bottom right, aimed up and inwards.
    const pieces: Piece[] = Array.from({ length: 160 }, (_, i) => {
      const fromLeft = i % 2 === 0;
      const angle = (fromLeft ? -60 : -120) * (Math.PI / 180) + (Math.random() - 0.5) * 0.7;
      const speed = 9 + Math.random() * 9;
      return {
        x: fromLeft ? w * 0.08 : w * 0.92,
        y: h + 10,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * (h / 700 + 0.4),
        size: 6 + Math.random() * 6,
        spin: (Math.random() - 0.5) * 0.4,
        angle: Math.random() * Math.PI,
        color: COLORS[i % COLORS.length],
      };
    });

    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = now - start;
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = t > DURATION_MS - 600 ? Math.max(0, (DURATION_MS - t) / 600) : 1;
      for (const p of pieces) {
        p.vy += 0.32; // gravity
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.angle += p.spin;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      }
      if (t < DURATION_MS) frame = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, w, h);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(hide);
    };
  }, [reduce]);

  if (!visible) return null;
  return (
    <div className={styles.overlay} aria-live="polite">
      {!reduce && <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />}
      <div className={`${styles.banner} ${reduce ? styles.still : ""}`}>
        <span className={styles.big}>Home run!</span>
        <span className={styles.small}>100 points</span>
      </div>
    </div>
  );
}
