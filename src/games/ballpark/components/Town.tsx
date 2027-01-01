// Behind every Ballpark page on a computer: the ballpark lit up across town, low and dim.
import Scenery from "../../../lib/ui/Scenery";
import styles from "./Town.module.css";

const { buildings, windows, stars } = (() => {
  let seed = 77;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const town = { buildings: "", windows: "", stars: "" };
  for (let x = -10; x < 1440;) {
    const width = Math.round(34 + random() * 40);
    // Lower behind the ballpark, and lower still, and dark, behind the page's buttons.
    const middle = x > 200 && x < 1204;
    const top = Math.round(868 - random() * 80 * (middle ? 0.2 : x < 240 ? 0.4 : 1));
    town.buildings += `M${x} 900V${top}h${width}V900Z`;
    for (let y = top + 10; y < 876; y += 15)
      for (let across = 8; across < width - 9; across += 12) {
        if (random() < 0.14 && !middle) town.windows += `M${x + across} ${y}h4v5h-4z`;
      }
    x += width + 4;
  }
  // At the sides, where the cards and titles aren't.
  for (let i = 0; i < 16; i++) {
    const x = random() * 420;
    const r = (0.8 + random() * 1.3).toFixed(1);
    const [cx, cy] = [Math.round(x < 210 ? x : x + 1020), Math.round(random() * 480)];
    town.stars += `M${cx} ${cy}m-${r} 0a${r} ${r} 0 1 0 ${2 * +r} 0a${r} ${r} 0 1 0-${2 * +r} 0`;
  }
  return town;
})();

const ARCHES = Array.from({ length: 13 }, (_, i) => `M${408 + i * 49} 900v-54q0-17 16-17t16 17v54z`).join("");
const LAMPS = Array.from({ length: 8 }, (_, i) => `M${-29 + (i % 4) * 16} ${-187 + Math.floor(i / 4) * 15}a5 5 0 1 0 10 0a5 5 0 1 0-10 0`);

const Floodlight = ({ x, size }: { x: number; size: number }) => (
  <g transform={`translate(${x} 846) scale(${size})`}>
    <path d="M-4 0V-170h8V0Z" fill="#2a5f4a" />
    <rect x="-34" y="-196" width="68" height="34" rx="4" fill="#2a5f4a" />
    <path d={LAMPS.join("")} fill="#ffeeb8" />
  </g>
);

/** At the side, clear of the buttons under the cards. */
const Ballpark = () => (
  <g transform="translate(120 900) scale(0.32) translate(-720 -900)">
    <g opacity="0.55">
      <Floodlight x={430} size={1} />
      <Floodlight x={585} size={0.86} />
      <Floodlight x={855} size={0.86} />
      <Floodlight x={1010} size={1} />
    </g>
    <path d="M380 900V776Q720 724 1060 776V900Z" fill="#112e22" />
    <path d="M380 776Q720 724 1060 776" fill="none" stroke="#ffb935" strokeWidth="6" opacity="0.5" />
    <path d={ARCHES} fill="#ffcf6e" opacity="0.3" />
  </g>
);

export default function Town() {
  return (
    <Scenery className={styles.night} left={<Ballpark />}>
      <path d={stars} fill="#fff4d6" opacity="0.3" />
      <path d={buildings} fill="#0b1d15" />
      <path d={windows} fill="#ffcf6e" opacity="0.3" />
    </Scenery>
  );
}
