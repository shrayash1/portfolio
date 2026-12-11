import { qualityNow } from "./renderer";

/** Heavy extras (Jolt ragdolls, Recast navmesh) only on a pointer device above Lite: phones never download them. Read at the moment of use (quality can change). */
export function isCapable(quality: string = qualityNow, hover: boolean = typeof matchMedia === "function" && matchMedia("(hover: hover)").matches): boolean {
  return hover && quality !== "lite";
}
