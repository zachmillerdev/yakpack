// Hivemind's bees, drawn facing right.
import styles from "./Bees.module.css";

const INK = "#33230f";

/** The one that visits the meadow's flowers. */
export const Bee = () => (
  <svg className={styles.bee} viewBox="0 0 48 40" aria-hidden="true">
    <g stroke={INK} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
      <path className={styles.wing} d="M20 18C10 14 8 3 15 2.500C21 2 24 10 23 18z" fill="#fff" fillOpacity=".8" />
      <path d="M4.500 25l-3 .6" fill="none" />
      <ellipse cx="23" cy="26" rx="18" ry="11.500" fill="#ffc221" />
      <path d="M14.500 17.500c-2.500 5-2.500 12 0 17M23 15.500c-2.500 6-2.500 15 0 21" fill="none" strokeWidth="4.200" />
      <path className={styles.wing} d="M24 18C17 11 19 1.500 26 2C32.500 2.500 31 12 27 18z" fill="#fff" fillOpacity=".92" />
      <path d="M35 16.500c0-4 2-6.500 5-7.500M38.500 18.500c1-3.500 3-5 6-5" fill="none" strokeWidth="2" />
    </g>
    <circle cx="34" cy="24" r="1.900" fill={INK} />
    <path d="M34.500 29.500q2 1.500 3.500-.6" fill="none" stroke={INK} strokeWidth="1.700" strokeLinecap="round" />
    <circle cx="30.500" cy="28" r="1.700" fill="#f08c5a" opacity=".7" />
  </svg>
);

/** Wings, stripes and an eye over a player's dot, for the second it's a bee (Dot in roomParts.tsx). */
export const DotBee = () => (
  <svg className={styles.dotBee} viewBox="0 0 28 28" aria-hidden="true">
    <g className={styles.wing} fill="#fff" stroke={INK} strokeWidth="1.300">
      <path d="M13 9C7 7 5 1.500 9 1C12.500.6 14 5 14 9z" />
      <path d="M15 9C14 4 16 .5 19.500 1.200C23 2 20 7.500 16 9z" />
    </g>
    <path d="M11 8.700v10.600M15.500 8.200v11.600" stroke={INK} strokeWidth="2.200" />
    <circle cx="18.300" cy="12.800" r="1" fill="#fff" />
  </svg>
);
