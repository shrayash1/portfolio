import type * as THREE from "three";

// An arcade car, as pure maths (tested): throttle, brake, reverse, a handbrake, eased steering that bites with speed,
// a speed cap, a knock velocity from bumps that dies away, and push-out from wall boxes. The car's forward is -z at yaw 0,
// like the player's.

export const CAR = {
  accel: 7.5, // m/s² at full throttle from rest (tapers toward the cap)
  brake: 16, // m/s² braking (S while rolling forward, W while rolling back)
  reverse: 3.5, // m/s² in reverse
  coast: 1.6, // m/s² rolling to a stop with no pedal
  handbrake: 12, // m/s²
  max: 22, // m/s (~49 mph)
  maxRev: 5,
  turn: 1.9, // rad/s yaw at full lock, at town speeds
  wheel: 7, // how fast the wheel follows the stick (1/s)
  knockDecay: 4.5, // 1/s
  half: 2.1, // half length (m)
  r: 1.0, // the two body circles' radius (front and rear), for walls and bumps
};
export const MPH = 2.23694; // m/s -> mph

export interface CarState { x: number; z: number; yaw: number; speed: number; steer: number; kx: number; kz: number }
export type CarControl = { throttle: number; steer: number; handbrake: boolean };

export const newCar = (x: number, z: number, yaw: number): CarState => ({ x, z, yaw, speed: 0, steer: 0, kx: 0, kz: 0 });
export const forward = (yaw: number): [number, number] => [-Math.sin(yaw), -Math.cos(yaw)];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const toward = (v: number, to: number, by: number) => (v > to ? Math.max(to, v - by) : Math.min(to, v + by));

/** One step of the car. Mutates c. */
export function stepCar(c: CarState, ctl: CarControl, dt: number): void {
  const th = clamp(ctl.throttle, -1, 1), v0 = c.speed;
  if (th > 0.05) c.speed += (v0 < -0.3 ? CAR.brake : CAR.accel * Math.max(0.15, 1 - v0 / CAR.max)) * th * dt;
  else if (th < -0.05) c.speed += (v0 > 0.3 ? CAR.brake : CAR.reverse) * th * dt;
  else c.speed = toward(c.speed, 0, CAR.coast * dt);
  if ((v0 > 0.3 && th < -0.05 && c.speed < 0) || (v0 < -0.3 && th > 0.05 && c.speed > 0)) c.speed = 0; // a brake stops; it never flips into the other gear in one step
  if (ctl.handbrake) c.speed = toward(c.speed, 0, CAR.handbrake * dt);
  c.speed = clamp(c.speed, -CAR.maxRev, CAR.max);
  c.steer += (clamp(ctl.steer, -1, 1) - c.steer) * (1 - Math.exp(-dt * CAR.wheel));
  const bite = Math.min(1, Math.abs(c.speed) / 5) / (1 + Math.abs(c.speed) / 28); // none standing still; gentler at speed
  c.yaw -= c.steer * CAR.turn * bite * Math.sign(c.speed) * (ctl.handbrake ? 1.5 : 1) * dt; // D (steer > 0) turns right
  const [fx, fz] = forward(c.yaw);
  c.x += (fx * c.speed + c.kx) * dt; c.z += (fz * c.speed + c.kz) * dt;
  const d = Math.exp(-dt * CAR.knockDecay); c.kx *= d; c.kz *= d;
}

/** The two body circles' centres (front, rear). */
export const circles = (c: CarState): [number, number][] => {
  const [fx, fz] = forward(c.yaw), s = CAR.half - CAR.r;
  return [[c.x + fx * s, c.z + fz * s], [c.x - fx * s, c.z - fz * s]];
};

/** How far a circle at (px, pz) must move to leave box b (null when clear). */
function outOf(px: number, pz: number, r: number, b: THREE.Box3): [number, number] | null {
  const cx = clamp(px, b.min.x, b.max.x), cz = clamp(pz, b.min.z, b.max.z), dx = px - cx, dz = pz - cz, d = Math.hypot(dx, dz);
  if (d >= r) return null;
  if (d > 1e-6) return [(dx / d) * (r - d), (dz / d) * (r - d)];
  const o: [number, number][] = [[b.min.x - r - px, 0], [b.max.x + r - px, 0], [0, b.min.z - r - pz], [0, b.max.z + r - pz]];
  return o.reduce((a, v) => (Math.abs(v[0] + v[1]) < Math.abs(a[0] + a[1]) ? v : a));
}

/** Pushes the car out of wall boxes (at bumper height); a car driven into a wall stops with a small bounce. True if it hit. */
export function collideCar(c: CarState, boxes: THREE.Box3[]): boolean {
  let hit = false;
  for (let k = 0; k < 2; k++) for (const b of boxes) {
    if (b.min.y > 1.2 || b.max.y < 0.2) continue;
    const [px, pz] = circles(c)[k], m = outOf(px, pz, CAR.r, b);
    if (!m) continue;
    hit = true;
    c.x += m[0]; c.z += m[1];
    const l = Math.hypot(m[0], m[1]) || 1, nx = m[0] / l, nz = m[1] / l, [fx, fz] = forward(c.yaw);
    if ((fx * nx + fz * nz) * c.speed < 0) c.speed *= -0.2; // into the wall: bounce back a little
    const kn = c.kx * nx + c.kz * nz; if (kn < 0) { c.kx -= kn * nx; c.kz -= kn * nz; }
  }
  return hit;
}

/** Keeps the car inside the drivable area; hitting the edge scrubs the speed. */
export function boundCar(c: CarState, b: { minX: number; maxX: number; minZ: number; maxZ: number; keep?(p: { x: number; z: number }): unknown /* a world that isn't a box moves the point back in */ }): boolean {
  const q = { x: clamp(c.x, b.minX, b.maxX), z: clamp(c.z, b.minZ, b.maxZ) }; b.keep?.(q); const { x, z } = q;
  if (x === c.x && z === c.z) return false;
  c.x = x; c.z = z; c.speed *= 0.3; c.kx = c.kz = 0;
  return true;
}

/** Two cars touching: they are pushed apart and both get a knock (a jolt) along the contact, harder the faster they
 *  closed; both lose half their speed. Nothing breaks. Returns the jolt (m/s), 0 when they don't touch. */
export function bump(a: CarState, b: CarState): number {
  let best = Infinity, nx = 1, nz = 0;
  for (const [ax, az] of circles(a)) for (const [bx, bz] of circles(b)) {
    const d = Math.hypot(ax - bx, az - bz);
    if (d < best) { best = d; if (d > 1e-6) { nx = (ax - bx) / d; nz = (az - bz) / d; } }
  }
  if (best >= 2 * CAR.r) return 0;
  const pen = (2 * CAR.r - best) / 2;
  a.x += nx * pen; a.z += nz * pen; b.x -= nx * pen; b.z -= nz * pen;
  const [afx, afz] = forward(a.yaw), [bfx, bfz] = forward(b.yaw);
  const rel = (afx * a.speed + a.kx - bfx * b.speed - b.kx) * nx + (afz * a.speed + a.kz - bfz * b.speed - b.kz) * nz; // < 0: closing
  const j = Math.max(2, -rel * 0.8);
  a.kx += nx * j; a.kz += nz * j; b.kx -= nx * j; b.kz -= nz * j;
  a.speed *= 0.5; b.speed *= 0.5;
  return j;
}
