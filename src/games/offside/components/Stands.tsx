// Behind every Offside page on a computer: the pitch from behind the goal, in pale shades of the page's own green.
import Scenery from "../../../lib/ui/Scenery";
import styles from "./Stands.module.css";

const across = (count: number, line: (i: number) => string) => Array.from({ length: count }, (_, i) => line(i)).join("");
const STRIPES = across(8, (i) => {
  const at = i * 2 - 8;
  return `M${720 + at * 100} 852H${720 + (at + 1) * 100}L${720 + (at + 1) * 140} 900H${720 + at * 140}Z`;
});
const NET = across(12, (i) => `M${665 + i * 10} 810V852`) + across(4, (i) => `M655 ${817 + i * 9}H785`);
const LAMPS = across(10, (i) => `M${-26 + (i % 5) * 11} ${1 + Math.floor(i / 5) * 13}a4 4 0 1 0 8 0a4 4 0 1 0-8 0`);

const Floodlight = ({ x }: { x: number }) => (
  <g transform={`translate(${x} 712)`}>
    <path d="M-3 20L-6 140H6L3 20Z" fill="#d9e8d3" />
    <rect x="-30" y="-8" width="60" height="32" rx="5" fill="#d9e8d3" />
    <path d={LAMPS} fill="#f7fbf4" />
  </g>
);

export default function Stands() {
  return (
    <Scenery className={styles.sky} left={<Floodlight x={105} />} right={<Floodlight x={1335} />}>
      <path d="M0 852H1440V900H0Z" fill="#dcebd6" />
      <path d={STRIPES} fill="#e4f0df" />
      <g fill="none" stroke="#f7fbf4" strokeWidth="4">
        <path d="M0 854H1440M500 854L460 884H980L940 854M610 854L596 868H844L830 854" />
      </g>
      <g fill="none" stroke="#cfe1c8">
        <path d={NET} strokeWidth="1" />
        <path d="M655 854V808H785V854" strokeWidth="5" strokeLinejoin="round" />
      </g>
    </Scenery>
  );
}
