import { angleDiff } from "./camera";

// How a body moves (pure, tested): speed builds up and dies away, a turn takes longer the faster you go, the body banks
// into it, and the walk melts into the run instead of switching.
export const WALK_V = 2, SPRINT_V = 5.4; // (a brisk walk and a good run: at 2.6 and 7 the legs could only race or glide)
const START = 9, STOP = 13, REVERSE = 20, AIR = 3; // m/s²
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Moves the velocity (mutated) toward the wanted one by at most what the legs can give; hardly at all in the air. */
export function accelerate(vel: { x: number; z: number }, wx: number, wz: number, dt: number, air = false) {
  const dx = wx - vel.x, dz = wz - vel.z, d = Math.hypot(dx, dz), dot = wx * vel.x + wz * vel.z;
  const a = air ? AIR : dot < 0 ? REVERSE : Math.hypot(wx, wz) < Math.hypot(vel.x, vel.z) ? STOP : START, step = a * Math.max(0, dt); // (a frame's clock can start a hair before zero)
  if (d <= step) { vel.x = wx; vel.z = wz; } else { vel.x += (dx / d) * step; vel.z += (dz / d) * step; }
}
/** How far to turn this frame toward the heading: quick on foot, wider at a sprint. */
export const turn = (yaw: number, heading: number, speed: number, dt: number) => angleDiff(heading, yaw) * (1 - Math.exp(-dt * (12 - 5 * clamp(speed / SPRINT_V, 0, 1))));
/** Lean into a turn (radians, + = left, like yaw). */
export const bank = (yawRate: number, speed: number) => clamp(yawRate * speed * 0.011, -0.16, 0.16);
/** 0 walking .. 1 at a full sprint: the camera's pull-back. */
export const sprintK = (speed: number) => { const k = clamp((speed - WALK_V - 0.4) / (SPRINT_V - WALK_V - 0.4), 0, 1); return k * k * (3 - 2 * k); };
/** The share of the run in the walk/run blend. */
export const runShare = (speed: number) => clamp((speed - 2.2) / 1.5, 0, 1);
/** Cycles per second so the planted foot keeps up with the ground: `walk` and `jog` are metres covered per cycle. */
export const cadence = (speed: number, walk: number, jog: number) => speed / (walk + (jog - walk) * runShare(speed));

/** On a diagonal the follow camera drifts round with you while you leave the view alone. Straight ahead, sideways and toward
 *  it: nothing (your keys are relative to the camera, so swinging it on a sidestep would walk you in circles). */
export function recentre(camYaw: number, bodyYaw: number, speed: number, idle: number, dt: number) {
  const d = angleDiff(bodyYaw, camYaw);
  if (idle < 1.5 || speed < 1 || Math.abs(d) > 1.5) return 0;
  return d * Math.cos(d) ** 2 * (1 - Math.exp(-dt * 0.55 * Math.min(1, idle - 1.5)));
}

/** Knees giving on landing: a damped spring kicked by the fall. */
export class Landing {
  y = 0; private v = 0;
  hit(k = 1) { this.v = 2.6 * k; }
  step(dt: number) { this.v += (-170 * this.y - 20 * this.v) * dt; this.y = Math.max(0, this.y + this.v * dt); if (!this.y && this.v < 0) this.v = 0; return this.y; }
}
