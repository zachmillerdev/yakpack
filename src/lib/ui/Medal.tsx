import styles from "./Medal.module.css";

const METALS = {
  1: { name: "Gold", light: "#ffe27a", dark: "#c9930e", ribbon: "#d6453d" },
  2: { name: "Silver", light: "#f2f5f7", dark: "#9aa6b0", ribbon: "#3f7fd1" },
  3: { name: "Bronze", light: "#f0b27a", dark: "#a2602b", ribbon: "#3a9a5c" },
} as const;

interface Props {
  /** 1 for gold, 2 for silver, 3 for bronze. */
  place: 1 | 2 | 3;
  /** Height in pixels. */
  size?: number;
}

/** A gold, silver or bronze medal on a ribbon. */
export default function Medal({ place, size = 28 }: Props) {
  const m = METALS[place];
  const gradient = `medal-${place}`;
  return (
    <svg className={styles.medal} width={(size * 24) / 32} height={size} viewBox="0 0 24 32" role="img" aria-label={`${m.name} medal`}>
      <title>{`${m.name} medal`}</title>
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={m.light} />
          <stop offset="1" stopColor={m.dark} />
        </linearGradient>
      </defs>
      <path d="M5 0h6l3 11h-6z" fill={m.ribbon} />
      <path d="M19 0h-6l-3 11h6z" fill={m.ribbon} opacity="0.8" />
      <circle cx="12" cy="21" r="10" fill={`url(#${gradient})`} stroke={m.dark} strokeWidth="1.2" />
      <circle cx="12" cy="21" r="7" fill="none" stroke={m.light} strokeOpacity="0.7" strokeWidth="0.8" />
      <text x="12" y="25" textAnchor="middle" fontSize="10" fontWeight="700" fontFamily="Oswald, sans-serif" fill={m.dark}>
        {place}
      </text>
    </svg>
  );
}

/**
 * Medal places for a list of scores, highest first, with ties sharing a place (two players on the top score
 * both get gold, and the next player gets bronze). Returns the place for each score, in the same order.
 */
export function medalPlaces(scores: number[]): (1 | 2 | 3 | null)[] {
  return scores.map((s) => {
    const place = 1 + scores.filter((o) => o > s).length;
    return place <= 3 ? (place as 1 | 2 | 3) : null;
  });
}
