// The car you drive, arcade-style (pure, deterministic, tested), at a fixed 120 Hz step:
// - it goes where it points: the velocity stays locked to the heading (the tyres soak up any sideways slide within a
//   fraction of a second), so there's no sliding about at normal speeds, and none when reversing;
// - quick off the line, the push fading toward the top speed (a power curve), strong brakes, engine braking on lift-off;
// - S when stopped reverses straight back (~10 mph), the steering mirrored like a real car's;
// - the turn comes from the wheels' angle (a kinematic bicycle: yaw rate = speed × tan(angle) / wheelbase), the angle
//   narrowing with speed: tight when slow, smooth when fast, and it can't spin out;
// - past the tyres' limit (latG) the car understeers a touch and the back loosens for a moment, then it recovers;
// - the handbrake lets the back step out: the grip that holds the car to its heading drops, the turn tightens, and the
//   slide recovers by itself when you let go;
// - the body's pitch (from the acceleration), roll (from the sideways acceleration) and bounce, the gears and the rev counter are cosmetic (they drive the look, the HUD, the sound).
// It drives a CarState (x, z, yaw, speed = forward velocity), so walls, bumps, rules and traffic work as before.
import type { CarState } from "./car";

export interface Params {
  accel: number; // m/s² from rest at full throttle (a power curve: it fades toward the top speed)
  latG: number; // m/s², the most sideways acceleration the tyres hold on a dry road (past it: understeer, then a brief slide)
  vmax: number; // m/s, top speed
  brake: number; // m/s² on the brake
  reverse: number; // m/s, top speed backwards
  maxSteer: number; // rad, the wheels' angle at a crawl
  wheelbase: number; // m
  grip: number; // how fast a sideways slide dies away (1/s); the handbrake cuts it
  wheelR: number; idle: number; redline: number; gears: number[]; final: number; // for the rev counter and the sound
}
const base: Params = { accel: 7.6, vmax: 24.9, brake: 13, reverse: 4.5, maxSteer: 0.6, wheelbase: 2.65, latG: 14, grip: 14, wheelR: 0.31, idle: 850, redline: 6500, gears: [3.4, 2.1, 1.45, 1.1, 0.86], final: 3.9 };
/** Per model: car-1 (a nimble hatch), car-2 (a sedan), the special truck (heavier, slower to turn), police (quick). */
export const PARAMS: Record<"car1" | "car2" | "truck" | "police", Params> = {
  car1: base,
  car2: { ...base, accel: 9.3, maxSteer: 0.57, wheelbase: 2.75 },
  truck: { ...base, accel: 8.4, vmax: 23.5, brake: 11, maxSteer: 0.5, wheelbase: 3.5, wheelR: 0.42, gears: [3.0, 1.9, 1.35, 1.05, 0.8], final: 3.6 },
  police: { ...base, accel: 10.8, vmax: 26.5, brake: 14 },
};
export const paramsFor = (model: number, police = false) => (police ? PARAMS.police : model === 2 || (model >= 11 && model <= 15) ? PARAMS.truck : model === 1 || model === 5 || model === 6 || model === 18 || model === 19 ? PARAMS.car2 : PARAMS.car1); // the vans and trucks heavy, the sports cars quick
/** Grip by surface (it scales the acceleration, the braking and how fast a slide dies away). */
export const GRIP: Record<string, number> = { road: 1.0, stone: 0.95, wood: 0.9, carpet: 0.9, grass: 0.7, scree: 0.75, gravel: 0.75, snow: 0.5, wet: 0.65 };

export interface Sim {
  vl: number; r: number; // sideways velocity (to the left), yaw rate (left positive)
  gear: number; rpm: number; shiftT: number; manual: boolean; // gear: -1 reverse, 1..5 (cosmetic: the rev counter, the sound)
  steer: number; // the front wheels' angle (rad, left positive)
  pitch: number; pitchV: number; roll: number; rollV: number; heave: number; heaveV: number; // the body on its springs (cosmetic)
  spin: number; // the wheels' angle (rad)
  ax: number; ay: number; // accelerations (m/s²), forward and left
  slip: number; // how much it's sliding (rad of sideslip; 1 = a locked or spinning rear): the tyre screech
  abs: boolean; load: number; // (no ABS in the arcade model); engine load 0..1
  acc: number; // the fixed-step accumulator (s)
  shifted: number; // gear changes so far (for the blip)
}
export const newSim = (gear = 1): Sim => ({ vl: 0, r: 0, gear, rpm: 850, shiftT: 0, manual: false, steer: 0, pitch: 0, pitchV: 0, roll: 0, rollV: 0, heave: 0, heaveV: 0, spin: 0, ax: 0, ay: 0, slip: 0, abs: false, load: 0, acc: 0, shifted: 0 });
/** throttle -1..1 (S: brake while rolling forward, reverse once stopped), steer -1..1 (D right), handbrake; shift for manual; assist 0..1 (touch: 1). */
export type Controls = { throttle: number; steer: number; handbrake: boolean; shiftUp?: boolean; shiftDown?: boolean; assist?: number };

export const STEP = 1 / 120, G = 9.81, MPS_TO_MPH = 2.23694;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const toward = (v: number, to: number, by: number) => (v > to ? Math.max(to, v - by) : Math.min(to, v + by));

/** Steps the car by dt in fixed 1/120 s steps (a remainder waits for the next call). grip: the surface's multiplier;
 *  damage 0..1; bump: a vertical kick to the (cosmetic) springs this frame, m/s. Mutates c and s. */
export function stepVehicle(c: CarState, s: Sim, p: Params, ctl: Controls, dt: number, grip = 1, damage = 0, bump = 0) {
  s.heaveV += bump;
  s.acc += dt;
  while (s.acc >= STEP - 1e-9) { s.acc -= STEP; tick(c, s, p, ctl, grip, damage); }
}

function tick(c: CarState, s: Sim, p: Params, ctl: Controls, surf: number, damage: number) {
  const h = STEP, u0 = c.speed, au = Math.abs(u0), th = clamp(ctl.throttle, -1, 1), dmg = clamp(damage, 0, 1);
  const vmax = p.vmax * (1 - 0.35 * dmg); // damage takes the top speed down
  // ---- pedals: W drives (or brakes while rolling back); S brakes while rolling forward, then reverses
  let a = 0;
  if (th > 0.05) a = u0 < -0.3 ? p.brake * th : p.accel * surf * th * Math.max(0, 1 - (u0 / (vmax * 1.03)) ** 2); // power curve: strong at low speed, fading to the top speed
  else if (th < -0.05) a = u0 > 0.3 ? p.brake * th : -p.accel * 0.5 * -th * Math.max(0, 1 - (-u0 / p.reverse) ** 2);
  let u = u0 + a * h;
  if (Math.abs(th) <= 0.05) u = toward(u, 0, (0.6 + 0.03 * au + 0.0012 * u * u) * h); // lift off: a gentle coast (rolling and air)
  if ((u0 > 0.3 && th < -0.05 && u < 0) || (u0 < -0.3 && th > 0.05 && u > 0)) u = 0; // the brake stops it; it doesn't flip gear in one step
  if (ctl.handbrake) u = toward(u, 0, 4 * h); // the handbrake scrubs a little speed
  c.speed = u = clamp(u, -p.reverse, vmax);
  // ---- steering: the wheels' angle narrows with speed (tight at a crawl, smooth fast); a touch more on the handbrake
  const lock = p.maxSteer / (1 + (au / (7 + 3 * (ctl.assist ?? 0.5))) ** 1.5) * (ctl.handbrake ? 1.6 : 1);
  const want = -clamp(ctl.steer, -1, 1) * lock + dmg * 0.025; // left positive; damage pulls it a little
  const slew = Math.max(lock, 0.04) / (0.12 + 0.012 * au) * h; // the wheel eases over more slowly at speed (touch-friendly)
  s.steer += clamp(want - s.steer, -slew, slew);
  // ---- the turn: from the wheels (kinematic), so reversing mirrors it and nothing spins out
  let r = (u * Math.tan(s.steer)) / p.wheelbase * (ctl.handbrake && au > 4 ? 1.35 : 1), over = 0;
  // the tyres' limit: past it the car turns less than the wheels ask (understeer) and the back loosens a moment (a slide)
  const rCap = (p.latG * surf) / Math.max(au, 1);
  if (!ctl.handbrake && Math.abs(r) > rCap) { const lost = Math.abs(r) - rCap; over = Math.sign(r) * lost * 0.35; r = Math.sign(r) * (rCap + lost * 0.35); }
  // the velocity: forward (u) plus any sideways slide (vl). Turning swings the heading; the slide is what the velocity
  // keeps of the old heading, and the tyres' grip kills it fast (the handbrake lets it live a moment: a drift)
  c.yaw += r * h;
  let k = (ctl.handbrake ? 2.2 : p.grip) * surf;
  if (over !== 0) k *= 0.4;
  const vl0 = s.vl + (ctl.handbrake && au > 4 ? -u * r * h : -u * over * h); // on the handbrake the car keeps going the old way for a bit
  s.vl = vl0 * Math.exp(-k * h);
  if (au < 0.5) s.vl *= 0.8;
  const fwx = -Math.sin(c.yaw), fwz = -Math.cos(c.yaw), lx = -Math.cos(c.yaw), lz = Math.sin(c.yaw);
  c.x += (fwx * u + lx * s.vl + c.kx) * h; c.z += (fwz * u + lz * s.vl + c.kz) * h;
  const kd = Math.exp(-h * 4.5); c.kx *= kd; c.kz *= kd;
  c.steer = -s.steer / p.maxSteer;
  s.r = r; s.ax = (u - u0) / h; s.ay = u * r;
  s.slip = ctl.handbrake && au > 4 ? Math.max(0.3, Math.abs(Math.atan2(s.vl, Math.max(au, 1)))) : Math.abs(Math.atan2(s.vl, Math.max(au, 1)));
  // ---- gears and revs (cosmetic): up near the redline, down when low
  const ratio = (g: number) => (g < 0 ? 3.2 : p.gears[g - 1]) * p.final;
  if (u < -0.3) s.gear = -1; else if (s.gear < 0 && u > -0.1) s.gear = 1;
  if (s.shiftT > 0) s.shiftT -= h;
  const wheelRpm = (au / p.wheelR) * ratio(s.gear) * (60 / (2 * Math.PI));
  if (s.gear > 0 && s.shiftT <= 0) {
    const up = s.manual ? ctl.shiftUp : wheelRpm > p.redline * 0.85 && th > 0.1, down = s.manual ? ctl.shiftDown : wheelRpm < p.redline * 0.35;
    if (up && s.gear < p.gears.length) { s.gear++; s.shiftT = 0.18; s.shifted++; } else if (down && s.gear > 1) { s.gear--; s.shiftT = 0.12; s.shifted++; }
  }
  s.rpm = clamp(Math.max(p.idle + Math.abs(th) * 1300 * (au < 3 ? 1 : 0), wheelRpm), p.idle, p.redline * 1.02);
  s.load = clamp(Math.abs(th) * (s.shiftT > 0 ? 0.2 : 1), 0, 1);
  // ---- the body on its springs (cosmetic, small): a dip under braking, a squat on the gas, a lean in turns
  const spring = (x: number, v: number, target: number, w: number, z: number) => v + (w * w * (target - x) - 2 * z * w * v) * h;
  s.pitchV = spring(s.pitch, s.pitchV, -clamp(s.ax, -14, 8) * 0.0035, 14, 0.85); s.pitch += s.pitchV * h;
  s.rollV = spring(s.roll, s.rollV, clamp(s.ay, -14, 14) * 0.0035, 13, 0.85); s.roll += s.rollV * h;
  s.heaveV = spring(s.heave, s.heaveV, 0, 16, 0.75); s.heave += s.heaveV * h;
  s.spin += (u / p.wheelR) * h;
}

/** The gear for the HUD: R, N (stopped), 1..5. */
export const gearLabel = (s: Sim, speed: number) => (s.gear < 0 ? "R" : Math.abs(speed) < 0.2 && s.gear === 1 ? "N" : String(s.gear));
