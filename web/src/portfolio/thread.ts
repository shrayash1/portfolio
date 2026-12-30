/** The threads the art hangs from: every card pulls its own point of the thread, so card and thread can never part. */

/** How far the thread hangs at x (0 to 1 along it) before anything moves. */
export const sag = (x: number, depth: number) => 4 * depth * x * (1 - x);

/** The thread as an SVG path: through every point, each stretch drooping a little under its own weight. */
export function threadPath(p: [number, number][]) {
  return p.slice(1).reduce((d, [x, y], i) => {
    const [a, b] = p[i];
    return `${d} Q${((a + x) / 2).toFixed(1)},${((b + y) / 2 + (x - a) * 0.025).toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`;
  }, `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`);
}

/** One card on the thread: drop and its speed (px), swing and its speed (degrees). */
export type Hung = { y: number; v: number; a: number; w: number };

/** Moves a row on by dt seconds. A card that dips pulls its neighbours with it; everything comes to rest. Returns whether it still moves. */
export function swing(row: Hung[], dt: number) {
  const y = row.map((c) => c.y);
  row.forEach((c, i) => {
    c.v += (-170 * y[i] + 55 * ((y[i - 1] ?? 0) + (y[i + 1] ?? 0) - 2 * y[i]) - 7 * c.v) * dt;
    c.w += (-(46 + 5 * (i % 3)) * c.a - 2.6 * c.w) * dt; // each swings in its own time
    c.y += c.v * dt; c.a += c.w * dt;
  });
  return row.some((c) => Math.abs(c.y) + Math.abs(c.a) + (Math.abs(c.v) + Math.abs(c.w)) / 10 > 0.05);
}
