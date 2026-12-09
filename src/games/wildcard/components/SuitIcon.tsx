import type { Suit } from "../settings";

/** Each suit's drawing, on a 24×24 grid, in the card's text color. Lines are strokes; the rest is filled. */
const PATHS: Record<Suit | "spark", { fill?: string; stroke?: string; strokeWidth?: number }> = {
  paw: {
    fill: "M6 6.2a2.2 2.8 0 1 1 0 5.6 2.2 2.8 0 0 1 0-5.6zM10 2.7a2.2 2.8 0 1 1 0 5.6 2.2 2.8 0 0 1 0-5.6zM14 2.7a2.2 2.8 0 1 1 0 5.6 2.2 2.8 0 0 1 0-5.6zM18 6.2a2.2 2.8 0 1 1 0 5.6 2.2 2.8 0 0 1 0-5.6zM12 10.5c-3.2 0-6.5 4-6.5 7 0 2 1.6 3 3.3 3 1.3 0 2.1-.7 3.2-.7s1.9.7 3.2.7c1.7 0 3.3-1 3.3-3 0-3-3.3-7-6.5-7z",
  },
  feather: { fill: "M20 3c-6 0-11 4-12.5 10.5L5 21l1.6.4 1.6-4.2C14 16.6 20 12 20 3zM9.6 14.4l6-6.4-6.8 7.6z" },
  fish: { fill: "M3 12c3-4.5 7-6 10.5-6 3.2 0 5.3 2.4 6 4.2L23 7.5v9l-3.5-2.7C18.8 15.6 16.7 18 13.5 18 10 18 6 16.5 3 12z" },
  frog: {
    fill: "M7.5 4.3a3.2 3.2 0 1 1 0 6.4 3.2 3.2 0 0 1 0-6.4zM16.5 4.3a3.2 3.2 0 1 1 0 6.4 3.2 3.2 0 0 1 0-6.4zM3 15c0-4 4-6.5 9-6.5s9 2.5 9 6.5c0 3-3.5 5-9 5s-9-2-9-5z",
  },
  scale: {
    fill: "M12 1.8a2.4 2.4 0 1 1 0 4.8 2.4 2.4 0 0 1 0-4.8zM12 6c1.9 0 3.2 2.3 3.2 5.2S13.9 16.6 12 16.6 8.8 14.1 8.8 11.2 10.1 6 12 6z",
    stroke: "M12 15.5c0 3 1.5 4.6 4 6M9.4 8.8 6.2 7.4 5 5M14.6 8.8l3.2-1.4L19 5M9.3 13.2l-3.1 1.7L5 17.5M14.7 13.2l3.1 1.7 1.2 2.6",
    strokeWidth: 1.8,
  },
  bug: {
    fill: "M12 6.5a5.2 7 0 1 1 0 14 5.2 7 0 0 1 0-14zM12 2.4a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2z",
    stroke: "M6.5 9 3 7M6.3 13.5H2.5M6.8 18 3.5 20.5M17.5 9 21 7M17.7 13.5h3.8M17.2 18l3.3 2.5",
    strokeWidth: 1.6,
  },
  spider: {
    fill: "M12 5.9a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2zM12 10.4a3.6 4.6 0 1 1 0 9.2 3.6 4.6 0 0 1 0-9.2z",
    stroke:
      "M9.5 11 4 7.5 3 3M9 13.5 3 12.5 1.5 9M9 16 3.5 18 2.5 22M10 18.5 7 21.5M14.5 11 20 7.5 21 3M15 13.5 21 12.5 22.5 9M15 16 20.5 18 21.5 22M14 18.5 17 21.5",
    strokeWidth: 1.5,
  },
  crab: {
    fill: "M12 10a6.5 4.5 0 1 1 0 9 6.5 4.5 0 0 1 0-9zM5.5 4.5c-2 1-2.5 3.5-1 5l2.5-1.5-1-1.2 1.8-1.3zM18.5 4.5c2 1 2.5 3.5 1 5L17 8l1-1.2-1.8-1.3z",
    stroke: "M5 9.5 7 12M19 9.5 17 12M6 16.5 2.5 18M6.5 18.5 4 21.5M18 16.5l3.5 1.5M17.5 18.5l2.5 3",
    strokeWidth: 1.6,
  },
  shell: {
    stroke:
      "M12 2.5c5.5 0 9.5 4 9.5 9.2 0 5-3.8 8.8-8.6 8.8-4 0-7.1-3-7.1-6.8 0-3.2 2.5-5.6 5.6-5.6 2.5 0 4.4 1.9 4.4 4.2 0 1.9-1.5 3.3-3.3 3.3",
    strokeWidth: 2.4,
  },
  star: {
    fill: "M12 2.2c.9 0 1.4 1 2.1 3.6l.9 3.3 3.4.2c2.7.2 3.7.6 4 1.4.3.9-.5 1.6-2.6 3.3l-2.6 2.1.9 3.3c.7 2.6.7 3.7 0 4.2-.8.6-1.8 0-4-1.5L12 19.8l-2.9 1.9c-2.2 1.5-3.2 2.1-4 1.5-.7-.5-.7-1.6 0-4.2l.9-3.3-2.6-2.1C1.3 12 .5 11.4.8 10.5c.3-.8 1.3-1.2 4-1.4l3.4-.2.9-3.3C9.8 3.2 10.3 2.2 12 2.2z",
  },
  spark: { fill: "M12 0l2.6 9.4L24 12l-9.4 2.6L12 24l-2.6-9.4L0 12l9.4-2.6z" },
};

/** A suit (or a wildcard's sparkle) as a small drawing. Decoration only: hidden from screen readers. */
export default function SuitIcon({ suit, className }: { suit: Suit | "spark"; className?: string }) {
  const p = PATHS[suit];
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {p.fill && <path d={p.fill} fill="currentColor" />}
      {p.stroke && (
        <path d={p.stroke} fill="none" stroke="currentColor" strokeWidth={p.strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}
