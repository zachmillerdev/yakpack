// Behind every Her name page on a computer: a pink sky, with stars at the sides and clouds along the bottom.
import Scenery from "../../../lib/ui/Scenery";
import styles from "./Sky.module.css";

/** From the left, down, and size. */
const STARS: [x: number, y: number, size: number][] = [
  [28, 236, 0.9],
  [72, 204, 0.6],
  [44, 300, 1],
  [205, 262, 1.1],
  [120, 420, 0.7],
  [168, 118, 0.8],
  [62, 540, 0.8],
  [152, 508, 1],
  [214, 474, 0.7],
  [1262, 300, 0.8],
  [1318, 220, 1.1],
  [1366, 282, 1.2],
  [1296, 118, 0.7],
  [1404, 402, 0.7],
  [1236, 500, 0.8],
  [1382, 548, 1.1],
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
      <g fill="#f3cdf0">
        <Cloud x={20} y={690} size={1} />
        <Cloud x={1170} y={680} size={1} />
        <Cloud x={560} y={800} size={0.9} />
      </g>
      <g fill="#ffd7ea">
        <Cloud x={-40} y={790} size={1.1} />
        <Cloud x={330} y={846} size={0.9} />
        <Cloud x={820} y={850} size={0.9} />
        <Cloud x={1180} y={790} size={1.05} />
        <path d="M0 850H1440V900H0Z" />
      </g>
      <g fill="#fff3fa">
        <Cloud x={120} y={880} size={0.8} />
        <Cloud x={620} y={900} size={0.8} />
        <Cloud x={1040} y={890} size={0.8} />
      </g>
    </Scenery>
  );
}
