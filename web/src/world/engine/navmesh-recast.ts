import { init, NavMeshQuery } from "recast-navigation";
import { generateSoloNavMesh } from "recast-navigation/generators";
import type { NavBuilder, Navigator } from "./navmesh";

// The only file that imports Recast. A flat floor over the bounds (y = 0) plus the solid boxes; coarse cells.
const CS = 0.8, CH = 0.4;

export const buildRecast: NavBuilder = async (b, solids) => {
  const t0 = performance.now();
  await init();
  const pos: number[] = [b.minX, 0, b.minZ, b.maxX, 0, b.minZ, b.maxX, 0, b.maxZ, b.minX, 0, b.maxZ], idx: number[] = [0, 2, 1, 0, 3, 2]; // the floor, facing up
  for (const s of solids) {
    const n = pos.length / 3, { x0, z0, x1, z1, h } = s;
    pos.push(x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z1, x0, h, z0, x1, h, z0, x1, h, z1, x0, h, z1);
    for (const [a, c, d] of [[4, 6, 5], [4, 7, 6], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]]) idx.push(n + a, n + c, n + d);
  }
  // walkableHeight / Climb / Radius are in cells: a 1.8 m person, a 0.8 m step, a 0.8 m body
  const r = generateSoloNavMesh(new Float32Array(pos), new Uint32Array(idx), { cs: CS, ch: CH, walkableHeight: 5, walkableClimb: 2, walkableRadius: 1, walkableSlopeAngle: 45 });
  if (!r.success) throw new Error("navmesh failed");
  const nm = r.navMesh, q = new NavMeshQuery(nm), half = { x: 2, y: 1, z: 2 };
  const ms = performance.now() - t0;
  const nav: Navigator = {
    ms,
    route(ax, az, bx, bz) {
      const p = q.computePath({ x: ax, y: 0, z: az }, { x: bx, y: 0, z: bz }, { halfExtents: half });
      if (!p.success || p.path.length < 2) return null;
      return p.path.slice(1).map((v) => [v.x, v.z] as [number, number]);
    },
    dispose() { q.destroy(); nm.destroy(); },
  };
  return nav;
};
