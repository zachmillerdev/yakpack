// The way a bee flies: a smooth line through some points, as keyframes for one transform animation (cheap on a phone or TV).
export type Point = [x: number, y: number];

/** Points on the line between each two it goes through. */
const STEPS = 12;
/** Moving less than this sideways, it keeps facing the way it was. */
const TURN_PX = 0.5;

/** A smooth line through the points (Catmull-Rom). */
function curve(points: Point[]): Point[] {
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))]!;
  const line: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const between = (t: number, k: 0 | 1) =>
      0.5 *
      (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t ** 2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
    for (let s = 0; s < STEPS; s++) line.push([between(s / STEPS, 0), between(s / STEPS, 1)]);
  }
  return [...line, at(points.length - 1)];
}

/** Keyframes along the points at an even speed. It's drawn facing right, and turns at once (not squashed) to go left. */
export function flight(points: Point[]): { offset: number; transform: string }[] {
  const line = curve(points);
  const far = [0];
  for (let i = 1; i < line.length; i++) far.push(far[i - 1]! + Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]));
  const length = far.at(-1)! || 1;
  const frames: { offset: number; transform: string }[] = [];
  let facing = Math.sign(points.at(-1)![0] - points[0]![0]) || 1;
  line.forEach(([x, y], i) => {
    const across = i ? x - line[i - 1]![0] : 0;
    const now = Math.abs(across) > TURN_PX ? Math.sign(across) : facing;
    const offset = far[i]! / length;
    const place = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    if (now !== facing) frames.push({ offset, transform: `${place} scaleX(${facing})` });
    facing = now;
    frames.push({ offset, transform: `${place} scaleX(${facing})` });
  });
  return frames;
}
