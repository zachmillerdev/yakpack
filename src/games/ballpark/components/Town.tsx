// Behind every Ballpark page on a computer: the ballpark lit up across town, on a clear night.
import Scenery from "../../../lib/ui/Scenery";
import styles from "./Town.module.css";

const { buildings, windows, dimWindows, stars } = (() => {
  let seed = 77;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const town = { buildings: "", windows: "", dimWindows: "", stars: "" };
  for (let x = -10; x < 1440;) {
    const width = Math.round(46 + random() * 52);
    // Lower behind the ballpark.
    const top = Math.round(800 - (70 + random() * 150) * (x > 420 && x < 1010 ? 0.55 : 1));
    town.buildings += `M${x} 900V${top}h${width}V900Z`;
    for (let y = top + 14; y < 790; y += 20)
      for (let across = 10; across < width - 12; across += 15) {
        const lit = random();
        if (lit < 0.34) town[lit < 0.17 ? "windows" : "dimWindows"] += `M${x + across} ${y}h6v8h-6z`;
      }
    x += width + 4;
  }
  // At the sides, where the cards and titles aren't.
  for (let i = 0; i < 50; i++) {
    const x = random() * 420;
    const r = (0.8 + random() * 1.3).toFixed(1);
    const [cx, cy] = [Math.round(x < 210 ? x : x + 1020), Math.round(random() * 560)];
    if (Math.hypot(cx - 1335, cy - 185) < 60) continue; // The moon.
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

export default function Town() {
  return (
    <Scenery className={styles.night}>
      <path d={stars} fill="#fff4d6" opacity="0.6" />
      <path d="M1330 150a40 40 0 1 0 36 58a36 36 0 1 1-36-58z" fill="#ffe9b0" />
      <g fill="#ffe08a">
        <ellipse cx="720" cy="800" rx="520" ry="170" opacity="0.07" />
        <ellipse cx="720" cy="800" rx="360" ry="120" opacity="0.09" />
      </g>
      <path d={buildings} fill="#0f2c22" />
      <path d={windows} fill="#ffcf6e" opacity="0.8" />
      <path d={dimWindows} fill="#ffcf6e" opacity="0.45" />
      <Floodlight x={430} size={1} />
      <Floodlight x={585} size={0.86} />
      <Floodlight x={855} size={0.86} />
      <Floodlight x={1010} size={1} />
      <path d="M380 900V776Q720 724 1060 776V900Z" fill="#1b4a38" />
      <path d="M380 776Q720 724 1060 776" fill="none" stroke="#ffb935" strokeWidth="6" />
      <path d={ARCHES} fill="#ffcf6e" opacity="0.8" />
      <path d="M0 884H1440V900H0Z" fill="#0a1d16" />
    </Scenery>
  );
}
