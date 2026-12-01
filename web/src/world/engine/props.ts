// Breakable street props and pooled debris, as pure state (tested). A car hitting a prop at 4 m/s or more knocks it over
// (a hydrant bursts into a spray); slower, the prop holds and stops the car. A broken prop comes back 60 s later, once
// it is off-screen. Debris is a fixed pool: at the cap the oldest piece is reused.
import { CAR, circles, forward, type CarState } from "./car";

export type PropKind = "lamp" | "sign" | "hydrant" | "mailbox" | "trash" | "bench" | "fence" | "chair" | "meter" | "sapling" | "stall" | "tent" | "signal";
export const PROP_R: Record<PropKind, number> = { lamp: 0.2, sign: 0.15, hydrant: 0.3, mailbox: 0.35, trash: 0.35, bench: 0.8, fence: 0.9, chair: 0.3, meter: 0.15, sapling: 0.3, stall: 1.3, tent: 1.3, signal: 0.22 };
export const BREAK_SPEED = 4; // m/s
export const RESET_AFTER = 60; // s
export interface Prop { kind: PropKind; x: number; z: number; ry: number; down: boolean; t: number; fall: number; fx: number; fz: number }
export const newProp = (kind: PropKind, x: number, z: number, ry = 0): Prop => ({ kind, x, z, ry, down: false, t: 0, fall: 0, fx: 0, fz: 1 });

/** A car against a standing prop: "break" (it goes over in the car's direction, the car loses a little speed), "block"
 *  (too slow: the car is pushed off it and stops), or null when they don't touch. Mutates both. */
export function carHitsProp(c: CarState, p: Prop): "break" | "block" | null {
  if (p.down) return null;
  const r = CAR.r + PROP_R[p.kind];
  for (const [px, pz] of circles(c)) {
    const dx = px - p.x, dz = pz - p.z, d = Math.hypot(dx, dz);
    if (d >= r) continue;
    if (Math.abs(c.speed) >= BREAK_SPEED) {
      const [fx, fz] = forward(c.yaw), s = Math.sign(c.speed);
      p.down = true; p.t = 0; p.fall = 0; p.fx = fx * s; p.fz = fz * s;
      c.speed *= 0.85;
      return "break";
    }
    const k = d > 1e-6 ? (r - d) / d : 0; c.x += dx * k; c.z += dz * k; c.speed *= 0.3;
    return "block";
  }
  return null;
}

/** Advances the broken props (the fall eases in); a prop broken RESET_AFTER s ago comes back if offscreen(p). Returns
 *  the props that came back. */
export function stepProps(list: Prop[], dt: number, offscreen: (p: Prop) => boolean): Prop[] {
  const back: Prop[] = [];
  for (const p of list) {
    if (!p.down) continue;
    p.t += dt; p.fall = Math.min(1, p.fall + dt * 3.5);
    if (p.t >= RESET_AFTER && offscreen(p)) { p.down = false; p.t = 0; p.fall = 0; back.push(p); }
  }
  return back;
}

export const DEBRIS_CAP = 80;
export interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; color: number; size: number; rise: boolean; fire?: boolean } // fire: a flame puff (bright, it rises and dies)
/** A fixed pool of debris bits (shards, chips, smoke puffs, water drops). */
export class Debris {
  bits: Bit[] = []; private next = 0;
  constructor(readonly cap = DEBRIS_CAP) {}
  /** n bits at (x, y, z), flung along (ix, iz) and up, for `life` s. At the cap, the oldest are reused. */
  spawn(n: number, x: number, y: number, z: number, ix: number, iz: number, color: number, rnd: () => number, o: { life?: number; size?: number; rise?: boolean; up?: number; fire?: boolean } = {}) {
    for (let k = 0; k < n; k++) {
      const b: Bit = { x, y, z, vx: ix * (0.4 + rnd() * 0.8) + (rnd() - 0.5) * 3, vy: (o.up ?? 3) * (0.5 + rnd()), vz: iz * (0.4 + rnd() * 0.8) + (rnd() - 0.5) * 3, life: (o.life ?? 2.2) * (0.7 + rnd() * 0.6), color, size: (o.size ?? 0.14) * (0.6 + rnd() * 0.8), rise: !!o.rise, fire: o.fire };
      if (this.bits.length < this.cap) this.bits.push(b);
      else { this.bits[this.next] = b; this.next = (this.next + 1) % this.cap; }
    }
  }
  step(dt: number) {
    for (const b of this.bits) {
      if (b.life <= 0) continue;
      b.life -= dt;
      if (b.rise) { b.vy = 1.1; b.vx *= 0.96; b.vz *= 0.96; b.size += dt * 0.35; } // smoke drifts up and spreads
      else b.vy -= 9.8 * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (!b.rise && b.y < 0.05) { b.y = 0.05; b.vy *= -0.3; b.vx *= 0.6; b.vz *= 0.6; } // a bounce, then it settles
    }
  }
  get live() { return this.bits.filter((b) => b.life > 0).length; }
}
