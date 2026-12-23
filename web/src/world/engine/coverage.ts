import * as THREE from "three";

// The camera in a conversation: the whole pair first, then over the listener's shoulder to whoever speaks, closer as it goes on.
// It stays on one side of the line between them (their eyes keep meeting across the cut).
export type Cover = "two" | "over" | "close" | "solo";
export interface Setup { pos: THREE.Vector3; look: THREE.Vector3; fov: number; blur: number }
const UP = new THREE.Vector3(0, 1, 0);

/** A set-up on `face` (a head's position) spoken to `other`; side +1/-1: which side of the line the camera keeps to. Pure. */
export function coverage(kind: Cover, face: THREE.Vector3, other: THREE.Vector3, side: 1 | -1, fine = true): Setup {
  const dir = new THREE.Vector3(face.x - other.x, 0, face.z - other.z), dist = Math.max(0.6, dir.length()); if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1); dir.normalize();
  const s = new THREE.Vector3().crossVectors(UP, dir).multiplyScalar(side);
  if (kind === "two") {
    const mid = face.clone().add(other).multiplyScalar(0.5);
    return { pos: mid.clone().addScaledVector(s, 1.9 + dist * 0.75).addScaledVector(UP, 0.02), look: mid.addScaledVector(UP, -0.16), fov: 36, blur: 0.3 };
  }
  const lens = (tall: number, d: number) => THREE.MathUtils.radToDeg(2 * Math.atan(tall / 2 / d)); // how much of the person fills the picture (m), whatever the distance: far apart = a longer lens
  if (kind === "over") return { pos: other.clone().addScaledVector(dir, -0.62).addScaledVector(s, 0.42).addScaledVector(UP, 0.1), look: face.clone().addScaledVector(s, -0.12).addScaledVector(UP, -0.13), fov: lens(fine ? 1.05 : 1.3, dist + 0.62), blur: 0.55 };
  // a single: nearer the eye line; a face with little detail is kept a little further off
  const d = kind === "solo" ? 1.5 : fine ? 1.25 : 1.75;
  return { pos: face.clone().addScaledVector(dir, -d).addScaledVector(s, kind === "solo" ? 0.75 : 0.34).addScaledVector(UP, -0.02), look: face.clone().addScaledVector(s, -0.06).addScaledVector(UP, -0.06), fov: 30, blur: 0.75 };
}
/** The set-up for the n-th line of a conversation: the pair, then shoulders with a closer one in between; the last line is close. */
export const pick = (n: number, total: number): Cover => (n === 0 ? (total > 2 ? "two" : "over") : total > 2 && n === total - 1 ? "close" : n % 3 === 0 ? "close" : "over");
