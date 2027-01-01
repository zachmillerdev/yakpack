import Scenery from "../../../lib/ui/Scenery";
import styles from "./Windowsill.module.css";

/** A pie cooling on the windowsill, behind Slice's pages on a computer. Only pale shades of the page's own cream. */
export default function Windowsill() {
  return (
    <Scenery className={styles.wall} left={<Plant />} right={<Pie />}>
      <path d="M0 857H1440V870H0Z" fill="#f8e6cc" />
      <path d="M0 870H1440V900H0Z" fill="#fcf0de" />
    </Scenery>
  );
}

function Pie() {
  return (
    <g className={styles.pie}>
      <g transform="translate(1335 857) scale(.8)">
        <path d="M-92 -44H92L70 0H-70Z" fill="#f3dcbc" />
        <path d="M-104 -44Q-100 -62 -84 -60Q-40 -98 0 -98T84 -60Q100 -62 104 -44Z" fill="#f0d0a2" />
        <path d="M-30 -78l-8 18M0 -82v20M30 -78l8 18" stroke="#f8e2c2" strokeWidth="6" strokeLinecap="round" />
        <path
          d="M-30 -122q-14 -18 0 -36t0 -36M4 -130q-14 -20 0 -40t0 -40M38 -122q-14 -18 0 -36t0 -36"
          fill="none"
          stroke="#f8e8d2"
          strokeWidth="7"
          strokeLinecap="round"
        />
      </g>
    </g>
  );
}

function Plant() {
  return (
    <g transform="translate(110 857)">
      <path d="M-34 -58H34L26 0H-26Z" fill="#f3dcbc" />
      <path d="M-40 -66H40V-52H-40Z" fill="#eed2ab" />
      <path
        d="M0 -66V-128M0 -84Q-24 -90 -30 -114M0 -84Q24 -90 30 -114"
        fill="none"
        stroke="#e6dcb8"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <g fill="#ebe1bf">
        <ellipse cy="-138" rx="11" ry="18" />
        <ellipse cx="-34" cy="-124" rx="10" ry="16" transform="rotate(-24 -34 -124)" />
        <ellipse cx="34" cy="-124" rx="10" ry="16" transform="rotate(24 34 -124)" />
      </g>
    </g>
  );
}
