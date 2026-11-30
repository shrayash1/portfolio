// What the police can see, as pure maths (tested): a forward cone (60°, 35 m) from each car or officer, cut short where
// a building stands in the way (2D, at eye height: boxes taller than 1.5 m block it).
import type * as THREE from "three";

export const CONE_FOV = Math.PI / 3, CONE_RANGE = 35, FAN_RAYS = 14;
export type Eye = { x: number; z: number; yaw: number }; // yaw 0 looks toward -z (like the cars)

/** Distance along a ray from (x, z) in direction (dx, dz) to the first wall box it meets (Infinity if none). Pure. */
export function rayToBoxes(x: number, z: number, dx: number, dz: number, boxes: THREE.Box3[], max = CONE_RANGE): number {
  let best = Infinity;
  for (const b of boxes) {
    if (b.max.y < 1.5) continue; // low things (benches, kerbs) don't block a view
    if (Math.max(b.min.x - x, x - b.max.x, b.min.z - z, z - b.max.z) > max) continue; // too far to matter
    let t0 = 0, t1 = max;
    for (const [o, d, lo, hi] of [[x, dx, b.min.x, b.max.x], [z, dz, b.min.z, b.max.z]] as const) {
      if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) { t0 = Infinity; break; } continue; }
      let a = (lo - o) / d, c = (hi - o) / d; if (a > c) [a, c] = [c, a];
      t0 = Math.max(t0, a); t1 = Math.min(t1, c);
      if (t0 > t1) { t0 = Infinity; break; }
    }
    if (t0 < best) best = t0;
  }
  return best;
}

/** Inside the cone: within range and within half the field of view of the eye's heading. Pure. */
export function inCone(e: Eye, x: number, z: number, fov = CONE_FOV, range = CONE_RANGE): boolean {
  const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz);
  if (d > range) return false;
  if (d < 1.5) return true; // right beside them
  const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw);
  return (dx * fx + dz * fz) / d >= Math.cos(fov / 2);
}

/** A clear line between two points (no building in between). Pure. */
export const lineOfSight = (ax: number, az: number, bx: number, bz: number, boxes: THREE.Box3[]) => {
  const d = Math.hypot(bx - ax, bz - az);
  return d < 1e-6 || rayToBoxes(ax, az, (bx - ax) / d, (bz - az) / d, boxes, d) >= d;
};

/** The eye sees (x, z): in its cone and in clear view. */
export const sees = (e: Eye, x: number, z: number, boxes: THREE.Box3[]) => inCone(e, x, z) && lineOfSight(e.x, e.z, x, z, boxes);

/** The cone as a fan of points (the eye first, then FAN_RAYS + 1 points round the arc), each ray stopped at a wall. */
export function visionFan(e: Eye, boxes: THREE.Box3[], n = FAN_RAYS): [number, number][] {
  const out: [number, number][] = [[e.x, e.z]];
  for (let k = 0; k <= n; k++) {
    const a = e.yaw + CONE_FOV / 2 - (CONE_FOV * k) / n, dx = -Math.sin(a), dz = -Math.cos(a), r = Math.min(CONE_RANGE, rayToBoxes(e.x, e.z, dx, dz, boxes));
    out.push([e.x + dx * r, e.z + dz * r]);
  }
  return out;
}

export type Hideout = { x: number; z: number; r: number; name: string };
export const inHideout = (spots: Hideout[], x: number, z: number) => spots.find((h) => Math.hypot(h.x - x, h.z - z) <= h.r) ?? null;
