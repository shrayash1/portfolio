import * as THREE from "three";
import { pushOut, BODY_R } from "./camera";
import type { ChapterScene } from "../chapters/types";

/** Where a body dropped at (x, z) ends up after a few frames of the chapter's walls, furniture and posts pushing it out
 *  (the game's own order each frame: colliders, then the chapter's constrain). */
export function settle(ch: Pick<ChapterScene, "colliders" | "constrain" | "spawn" | "groundY">, x: number, z: number) {
  const p = new THREE.Vector3(x, ch.groundY?.(x, z) ?? ch.spawn.y, z);
  for (let k = 0; k < 4; k++) { // a few frames: a body pushed from one box into the next comes out of both
    if (ch.colliders?.length) pushOut(p, ch.colliders, BODY_R);
    ch.constrain?.(p);
    p.y = ch.groundY?.(p.x, p.z) ?? ch.spawn.y;
  }
  return p;
}

/** A flood fill over a grid (step h) inside the bounds, from the spawn, through every spot where a body stands without
 *  being pushed: returns a test for "can the body stand within r of (x, z)". For reachability tests. */
export function reachable(ch: Pick<ChapterScene, "colliders" | "constrain" | "spawn" | "bounds" | "groundY">, h = 0.2) {
  const b = ch.bounds, nx = Math.floor((b.maxX - b.minX) / h) + 1, nz = Math.floor((b.maxZ - b.minZ) / h) + 1, seen = new Uint8Array(nx * nz);
  const free = (x: number, z: number) => { const p = settle(ch, x, z); return Math.hypot(p.x - x, p.z - z) < 1e-6; };
  const start = Math.round((ch.spawn.x - b.minX) / h) + Math.round((ch.spawn.z - b.minZ) / h) * nx, q = [start];
  seen[start] = 1;
  while (q.length) {
    const c = q.pop()!, cx = c % nx, cz = (c - cx) / nx;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cx + dx, z = cz + dz, k = x + z * nx;
      if (x < 0 || z < 0 || x >= nx || z >= nz || seen[k]) continue;
      seen[k] = free(b.minX + x * h, b.minZ + z * h) ? 1 : 2;
      if (seen[k] === 1) q.push(k);
    }
  }
  return (x: number, z: number, r: number) => {
    for (let i = Math.max(0, Math.floor((x - r - b.minX) / h)); i <= Math.min(nx - 1, Math.ceil((x + r - b.minX) / h)); i++)
      for (let j = Math.max(0, Math.floor((z - r - b.minZ) / h)); j <= Math.min(nz - 1, Math.ceil((z + r - b.minZ) / h)); j++)
        if (seen[i + j * nx] === 1 && Math.hypot(b.minX + i * h - x, b.minZ + j * h - z) < r) return true;
    return false;
  };
}

/** The body can't walk into a solid: walking at it from each side (0.1 m steps, the walls and furniture pushing back
 *  each step, as in the game), it never ends up inside the footprint. */
export function blocks(ch: Pick<ChapterScene, "colliders" | "constrain" | "spawn" | "groundY">, x0: number, z0: number, x1: number, z1: number) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, inside = (p: THREE.Vector3) => p.x > x0 + 1e-3 && p.x < x1 - 1e-3 && p.z > z0 + 1e-3 && p.z < z1 - 1e-3;
  for (const [sx, sz] of [[x0 - 1.5, cz], [x1 + 1.5, cz], [cx, z0 - 1.5], [cx, z1 + 1.5]]) {
    const p = settle(ch, sx, sz);
    for (let k = 0; k < 60; k++) {
      const dx = cx - p.x, dz = cz - p.z, d = Math.hypot(dx, dz);
      if (d < 0.05) break;
      p.x += (dx / d) * 0.1; p.z += (dz / d) * 0.1;
      if (ch.colliders?.length) pushOut(p, ch.colliders, BODY_R);
      ch.constrain?.(p);
      p.y = ch.groundY?.(p.x, p.z) ?? ch.spawn.y;
      if (inside(p)) return false;
    }
  }
  return true;
}
