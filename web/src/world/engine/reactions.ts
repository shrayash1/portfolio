import * as THREE from "three";

// A shared NPC reaction (the player's punch now; a car hit or a ragdoll later call reactNpc too). Pure state machine:
// stagger = a step back and a lean, then back to the spot; knockdown = fall back, lie, get up. A cooldown follows so
// nobody is chained into the ground. Non-graphic: a cartoon stumble, no injury.
export type ReactKind = "stagger" | "knockdown" | "sidestep"; // sidestep: a small lean and step aside (someone bumped into you)
type Phase = "idle" | "stagger" | "fall" | "down" | "getup";
export const STAGGER_T = 0.7, FALL_T = 0.4, DOWN_T = 0.8, GETUP_T = 0.7, REACT_COOLDOWN = 1.5, STEP_BACK = 0.35, KNOCK_BACK = 0.8;
export const PUNCH_REACH = 1.4, PUNCH_HALF_ANGLE = 0.9, PUNCH_COOLDOWN = 0.45;

export interface ReactionPose { dx: number; dz: number; tilt: number } // offset from where it stood; tilt: rotation.x, backwards (rad)
const smooth = (k: number) => k * k * (3 - 2 * k);

export class Reaction {
  phase: Phase = "idle"; private t = 0; private cool = 0; private dirX = 0; private dirZ = 0; private big = false; private soft = false;
  get active() { return this.phase !== "idle"; }
  /** Start unless already reacting or cooling down. dir: the way it is pushed (away from the hit). */
  start(kind: ReactKind, dirX: number, dirZ: number): boolean {
    if (this.phase !== "idle" || this.cool > 0) return false;
    const l = Math.hypot(dirX, dirZ) || 1;
    this.dirX = dirX / l; this.dirZ = dirZ / l; this.t = 0; this.big = kind === "knockdown"; this.soft = kind === "sidestep";
    this.phase = this.big ? "fall" : "stagger";
    return true;
  }
  step(dt: number): ReactionPose {
    if (this.cool > 0) this.cool -= dt;
    let dist = 0, tilt = 0;
    if (this.phase !== "idle") {
      this.t += dt;
      switch (this.phase) {
        case "stagger": { const k = Math.min(1, this.t / STAGGER_T), s = Math.sin(Math.PI * k); dist = STEP_BACK * s * (this.soft ? 0.4 : 1); tilt = (this.soft ? 0.15 : 0.4) * s; if (k >= 1) this.end(); break; }
        case "fall": { const k = Math.min(1, this.t / FALL_T); dist = KNOCK_BACK * smooth(k); tilt = 1.45 * smooth(k); if (k >= 1) this.go("down"); break; }
        case "down": dist = KNOCK_BACK; tilt = 1.45; if (this.t >= DOWN_T) this.go("getup"); break;
        case "getup": { const k = Math.min(1, this.t / GETUP_T); dist = KNOCK_BACK * (1 - smooth(k)); tilt = 1.45 * (1 - smooth(k)); if (k >= 1) this.end(); break; }
      }
    }
    return { dx: this.dirX * dist, dz: this.dirZ * dist, tilt };
  }
  private go(p: Phase) { this.phase = p; this.t = 0; }
  private end() { this.phase = "idle"; this.t = 0; this.cool = REACT_COOLDOWN; }
}

/** Anything that can be hit: its figure's root and its reaction state (game.ts keeps one per NPC). */
export interface Reactable { root: THREE.Object3D; rx: Reaction; x0: number; z0: number; applied: ReactionPose; still?: boolean } // still: a sitter or a patroller keeps its place (only the lean)

export function makeReactable(root: THREE.Object3D, still = false): Reactable { return { root, rx: new Reaction(), x0: 0, z0: 0, applied: { dx: 0, dz: 0, tilt: 0 }, still }; }

/** Hit an NPC from `from` (a world point): it is pushed away from there. False while it is busy. */
export function reactNpc(n: Reactable, o: { kind: ReactKind; from: THREE.Vector3 }): boolean {
  return n.rx.start(o.kind, n.root.position.x - o.from.x, n.root.position.z - o.from.z);
}

/** Advance one NPC's reaction and pose its root (the offset is a delta, so a mover's own steps are kept). */
export function stepReactable(n: Reactable, dt: number) {
  const a = n.applied, p = n.rx.step(dt), r = n.root;
  if (!n.rx.active && p.tilt === 0 && a.tilt === 0 && a.dx === 0 && a.dz === 0) return;
  if (!n.still) { r.position.x += p.dx - a.dx; r.position.z += p.dz - a.dz; }
  r.rotation.order = "YXZ"; r.rotation.x = p.tilt;
  n.applied = n.still ? { dx: 0, dz: 0, tilt: p.tilt } : p;
}

/** Is an NPC at (nx, nz) in the punch: within reach, in front of a player at (px, pz) facing yaw (0 faces -z)? */
export function inPunchCone(px: number, pz: number, yaw: number, nx: number, nz: number, reach = PUNCH_REACH, half = PUNCH_HALF_ANGLE): boolean {
  const dx = nx - px, dz = nz - pz, d = Math.hypot(dx, dz);
  if (d > reach) return false;
  if (d < 0.05) return true;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  return (dx * fx + dz * fz) / d >= Math.cos(half);
}
