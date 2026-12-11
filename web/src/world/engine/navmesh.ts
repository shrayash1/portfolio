import { isCapable } from "./capable";

// Pathfinding for walking people on capable devices (Recast, built in navmesh-recast.ts: a dynamic import after the gate, own
// chunk, so phones never fetch it). Everything here is plain code; with no navigator the callers keep their straight routes.
export interface Rect { x0: number; z0: number; x1: number; z1: number; h: number } // a solid box: its footprint and height
export interface Navigator {
  /** Waypoints (x, z) from a to b around the solid boxes, or null (no path / not on the mesh): the caller walks straight. */
  route(ax: number, az: number, bx: number, bz: number): [number, number][] | null;
  ms: number; // build time
  dispose(): void;
}
export type NavBuilder = (bounds: { minX: number; maxX: number; minZ: number; maxZ: number }, solids: Rect[]) => Promise<Navigator>;

/** Build the navigator on a capable device; null on phones/Lite or if the library fails (the straight patrols stay). */
export async function loadNavigator(bounds: Parameters<NavBuilder>[0], solids: Rect[], build: NavBuilder = (b, s) => import("./navmesh-recast").then((m) => m.buildRecast(b, s)), gate: () => boolean = () => isCapable()): Promise<Navigator | null> {
  if (!gate()) return null;
  try { return await build(bounds, solids); } catch { return null; }
}
