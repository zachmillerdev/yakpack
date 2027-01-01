// Behind every Her name page on a computer: a few stars, and low clouds a shade pinker than the page.
import Scenery from "../../../lib/ui/Scenery";
import styles from "./Sky.module.css";

/** From the left, down, and size. */
const STARS: [x: number, y: number, size: number][] = [
  [64, 300, 0.7],
  [176, 196, 0.5],
  [128, 520, 0.6],
  [1290, 236, 0.6],
  [1384, 380, 0.7],
  [1262, 540, 0.5],
];
const STAR = "M0-14Q2-2 14 0Q2 2 0 14Q-2 2-14 0Q-2-2 0-14Z";

const Cloud = ({ x, y, size }: { x: number; y: number; size: number }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}>
    <circle r="70" />
    <circle cx="80" cy="-34" r="86" />
    <circle cx="180" cy="-10" r="74" />
    <circle cx="258" cy="14" r="52" />
    <circle cx="-66" cy="20" r="48" />
    <rect x="-114" y="20" width="424" height="400" rx="48" />
  </g>
);

export default function Sky() {
  return (
    <Scenery className={styles.sky}>
      <g fill="#fff">
        {STARS.map(([x, y, size]) => (
          <path key={`${x} ${y}`} d={STAR} transform={`translate(${x} ${y}) scale(${size})`} />
        ))}
      </g>
      <g fill="#f9ecfa">
        <Cloud x={-10} y={836} size={0.6} />
        <Cloud x={320} y={890} size={0.3} />
        <Cloud x={600} y={892} size={0.28} />
        <Cloud x={1000} y={890} size={0.3} />
        <Cloud x={1290} y={836} size={0.6} />
      </g>
      <g fill="#ffe8f3">
        <Cloud x={70} y={880} size={0.5} />
        <Cloud x={450} y={894} size={0.28} />
        <Cloud x={820} y={894} size={0.3} />
        <Cloud x={1262} y={880} size={0.5} />
        <path d="M0 886H1440V900H0Z" />
      </g>
    </Scenery>
  );
}
