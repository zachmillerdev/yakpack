// Behind every Offside page on a computer: the pitch from behind the goal, with the crowd across from you.
import Scenery from "../../../lib/ui/Scenery";
import styles from "./Stands.module.css";

const SHIRTS = ["#1c7a44", "#f7faf4", "#7fb591", "#f2b705", "#dfeede", "#4d9a68"];
const ROWS = 4;
const SEATS = 62;

/** The crowd, always the same one: a shape for each shirt colour, with everyone wearing it. */
const CROWD = (() => {
  const fans = SHIRTS.map(() => "");
  let seed = 23;
  for (let row = 0; row < ROWS; row++)
    for (let seat = 0; seat < SEATS; seat++) {
      seed = (seed * 16807) % 2147483647;
      const x = seat * 24 - 10 + (row % 2) * 12;
      // The stand's highest in the middle.
      const y = Math.round(652 + row * 24 - 50 * (1 - ((x - 720) / 720) ** 2));
      fans[seed % SHIRTS.length] += `M${x - 7} ${y}a7 7 0 1 0 14 0a7 7 0 1 0-14 0M${x - 10} ${y + 20}q0-13 10-13t10 13z`;
    }
  return fans;
})();

const across = (count: number, line: (i: number) => string) => Array.from({ length: count }, (_, i) => line(i)).join("");
const STRIPES = across(8, (i) => {
  const at = i * 2 - 8;
  return `M${720 + at * 92} 778H${720 + (at + 1) * 92}L${720 + (at + 1) * 150} 900H${720 + at * 150}Z`;
});
const NET = across(15, (i) => `M${622 + i * 14} 716V786`) + across(5, (i) => `M610 ${728 + i * 13}H830`);
const LAMPS = across(10, (i) => `M${-50 + (i % 5) * 21} ${2 + Math.floor(i / 5) * 25}a8 8 0 1 0 16 0a8 8 0 1 0-16 0`);

const Floodlight = ({ x }: { x: number }) => (
  <g transform={`translate(${x} 430)`}>
    <path d="M-5 40L-11 330H11L5 40Z" fill="#a9c6b6" />
    <rect x="-56" y="-16" width="112" height="62" rx="7" fill="#a9c6b6" />
    <path d={LAMPS} fill="#fffbe6" />
  </g>
);

export default function Stands() {
  return (
    <Scenery className={styles.sky}>
      <Floodlight x={120} />
      <Floodlight x={1320} />
      <path d="M0 640Q720 590 1440 640V780H0Z" fill="#bcd8c4" />
      {CROWD.map((d, i) => (
        <path key={SHIRTS[i]} d={d} fill={SHIRTS[i]} />
      ))}
      <path d="M0 748H1440V778H0Z" fill="#145c33" />
      <path d="M0 778H1440V900H0Z" fill="#7cc487" />
      <path d={STRIPES} fill="#8bce94" />
      <g fill="none" stroke="#fff">
        <path d="M0 786H1440M430 786L330 862H1110L1010 786M560 786L528 818H912L880 786M600 862Q720 896 840 862" strokeWidth="4.5" />
        <path d={NET} strokeWidth="1.2" opacity="0.85" />
        <path d="M610 788V712H830V788" strokeWidth="7" strokeLinejoin="round" />
      </g>
      <g transform="translate(1180 846) scale(0.85)" stroke="#24513a" strokeWidth="2.5">
        <circle r="20" fill="#fff" />
        <path d="M0-8L8-2L5 7H-5L-8-2Z" fill="#24513a" />
        <path d="M0-8V-19M8-2L18-6M5 7L11 16M-5 7L-11 16M-8-2L-18-6" />
      </g>
    </Scenery>
  );
}
