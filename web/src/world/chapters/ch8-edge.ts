import * as THREE from "three";

// The town's outer edge (Ch.8): the ring road that wanders round the square blocks, and past its verge the ragged line where you
// can go no farther. One hand-drawn curve; the streets out, traffic, police, lamps, the ramp and the map all read it. Pure.
export type P2 = [x: number, z: number];
const HALF = 6; // half the road's width (ch8-districts' RH)
/** The bends, clockwise on the map from the north-west corner: never nearer than 7 m to the blocks' square (±98). */
const BENDS: P2[] = [[-107, -107], [-78, -121], [-44, -111], [-8, -107], [30, -120], [68, -127], [109, -108], [122, -78], [115, -42], [125, -6], [133, 30], [124, 68], [109, 107], [84, 121], [46, 113], [6, 107], [-34, 111], [-70, 122], [-107, 107], [-122, 80], [-118, 44], [-109, 6], [-112, -36], [-124, -74]];
const N = 440;
/** The road's middle every 2 m, clockwise (north, east, south, west). */
export const RING: P2[] = new THREE.CatmullRomCurve3(BENDS.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, "centripetal").getSpacedPoints(N).slice(0, N).map((p) => [p.x, p.z]);
const at = (i: number) => RING[((i % N) + N) % N];
/** The way out of town, square to the road at sample i. */
export const outward = (i: number): P2 => { const a = at(i - 1), b = at(i + 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; };
/** The point `off` m outside the road's middle (inside: negative) at sample i. */
export const beside = (i: number, off: number): P2 => { const p = at(i), n = outward(i); return [p[0] + n[0] * off, p[1] + n[1] * off]; };

const TURNS = 720, turn = (x: number, z: number) => ((Math.atan2(z, x) / (Math.PI * 2) + 1) % 1) * TURNS;
const FACING = Array.from({ length: TURNS }, (_, k) => { let b = 0, bd = Infinity; RING.forEach(([x, z], i) => { const d = Math.abs(((turn(x, z) - k + TURNS * 1.5) % TURNS) - TURNS / 2); if (d < bd) { bd = d; b = i; } }); return b; }); // the sample in each direction from the middle of town
/** The nearest sample to a point, and how far the point is from the road's middle (inside: negative). */
export function nearRing(x: number, z: number): { i: number; gap: number } {
  const f = FACING[Math.floor(turn(x, z)) % TURNS]; let i = f, d = Infinity;
  for (let k = f - 18; k <= f + 18; k++) { const p = at(k), e = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (e < d) { d = e; i = k; } }
  i = (i + N) % N; const n = outward(i), p = at(i); return { i, gap: (x - p[0]) * n[0] + (z - p[1]) * n[1] };
}
export const onRing = (x: number, z: number) => Math.max(Math.abs(x), Math.abs(z)) > 98 && Math.abs(nearRing(x, z).gap) <= HALF;

/** Where a straight street (along `axis`, at `line`) meets the ring on its near (-1) or far (1) side: the point and the sample. */
export function crossing(axis: "x" | "z", line: number, side: 1 | -1): { x: number; z: number; i: number } {
  const c = axis === "x" ? 1 : 0, a = 1 - c;
  for (let i = 0; i < N; i++) { const p = at(i), q = at(i + 1); if (p[a] * side < 90 || (p[c] - line) * (q[c] - line) > 0) continue; const k = (line - p[c]) / (q[c] - p[c] || 1), v = p[a] + (q[a] - p[a]) * k; return axis === "x" ? { x: v, z: line, i } : { x: line, z: v, i }; }
  throw new Error(`no ring at ${axis} ${line}`);
}
/** The road's middle from one meeting to the next, clockwise, a point every `step` samples (both ends included). */
export function arc(a: { x: number; z: number; i: number }, b: { x: number; z: number; i: number }, step = 4): P2[] {
  const out: P2[] = [[a.x, a.z]], n = (b.i - a.i + N) % N; for (let k = step; k < n - 1; k += step) out.push(at(a.i + k)); out.push([b.x, b.z]); return out;
}
/** Level ground for the jump ramp: the southern bulge's lowest point on the map, where the road runs along x. */
export const LEVEL = RING.filter(([x, z]) => z > 0 && x > -90 && x < -50).reduce((a, b) => (b[1] > a[1] ? b : a));

/** How far the town goes in a direction (rad, from the middle): past the ring's verge, in and out like a wood's edge. */
export function edgeR(t: number): number {
  const p = RING[FACING[Math.floor(((t / (Math.PI * 2) + 2) % 1) * TURNS) % TURNS]];
  return Math.hypot(p[0], p[1]) + 15 + 11 * (0.5 + 0.28 * Math.sin(t * 7 + 1) + 0.16 * Math.sin(t * 12 + 4) + 0.06 * Math.sin(t * 23));
}
/** Keeps a body inside the edge, m metres short of it. True if it was past. */
export function keepIn(p: { x: number; z: number }, m = 0): boolean {
  const r = Math.hypot(p.x, p.z); if (r < 100) return false; const R = edgeR(Math.atan2(p.z, p.x)) - m; if (r <= R) return false;
  p.x *= R / r; p.z *= R / r; return true;
}
/** The edge as a line, for the map and the woods. */
export const EDGE_LINE: P2[] = Array.from({ length: 360 }, (_, k) => { const t = (k / 360) * Math.PI * 2, r = edgeR(t); return [Math.cos(t) * r, Math.sin(t) * r]; });
