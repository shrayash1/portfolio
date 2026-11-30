// A sim-lite car (pure, deterministic, tested), at a fixed 120 Hz step:
// - a bicycle model: front and rear axles with saturating tyres (F = μ·Fz·tanh(k·α)) and yaw inertia; under- and oversteer
//   come out of the grip balance; longitudinal load transfer moves grip between the axles;
// - an engine (a torque curve from idle to redline), an automatic 5-speed with a shift delay (or manual), reverse,
//   engine braking; ABS on the foot brake; the handbrake locks the rear (a drift);
// - a sprung body (pitch, roll, bounce: visual) and wheels that steer and spin;
// - grip per surface; damage pulls the steering and lowers the top speed;
// - steering made for keys and thumbs: the lock narrows with speed, and an assist catches a slide (stronger on touch).
// It drives a CarState (x, z, yaw, speed = forward velocity), so walls, bumps, rules and traffic work as before.
import type { CarState } from "./car";

export type Drive = "rwd" | "awd";
export interface Params {
  mass: number; // kg
  iz: number; // yaw inertia, kg·m²
  a: number; b: number; // centre of mass to front / rear axle, m
  h: number; // centre of mass height, m
  grip: number; // tyre μ on dry road
  k: number; // tyre slip stiffness (1/rad): how soon the lateral force saturates
  torque: number; // peak engine torque, N·m
  idle: number; redline: number; // rpm
  gears: number[]; final: number; // ratios (1st..5th), final drive
  wheelR: number; // m
  drag: number; // aero, N/(m/s)²
  roll: number; // rolling resistance, N/(m/s)
  brake: number; // max foot-brake force, N
  drive: Drive;
  maxSteer: number; // rad, at a standstill
  vmax: number; // m/s, a limiter
}
const base: Params = { mass: 1400, iz: 2100, a: 1.2, b: 1.45, h: 0.5, grip: 1.1, k: 12, torque: 215, idle: 850, redline: 6500, gears: [3.4, 2.1, 1.45, 1.1, 0.86], final: 3.9, wheelR: 0.31, drag: 0.42, roll: 14, brake: 9600, drive: "rwd", maxSteer: 0.6, vmax: 58 };
/** Per model: car-1 (a light hatch), car-2 (a sedan), the special truck (heavy, strong, all-wheel drive), police (quick, sticky). */
export const PARAMS: Record<"car1" | "car2" | "truck" | "police", Params> = {
  car1: base,
  car2: { ...base, mass: 1480, iz: 2300, torque: 222, a: 1.25, b: 1.5 },
  truck: { ...base, mass: 2900, iz: 5600, a: 1.6, b: 1.9, h: 0.75, grip: 0.95, torque: 900, gears: [3.0, 1.9, 1.35, 1.05, 0.8], final: 3.6, wheelR: 0.42, drag: 0.6, brake: 26000, drive: "awd", maxSteer: 0.55 },
  police: { ...base, mass: 1600, iz: 2500, torque: 330, grip: 1.18, brake: 11500, a: 1.25, b: 1.55 },
};
export const paramsFor = (model: number, police = false) => (police ? PARAMS.police : model === 2 ? PARAMS.truck : model === 1 ? PARAMS.car2 : PARAMS.car1);
/** Grip by surface (multiplies μ). */
export const GRIP: Record<string, number> = { road: 1.0, stone: 0.95, wood: 0.9, carpet: 0.9, grass: 0.6, scree: 0.7, gravel: 0.7, snow: 0.4, wet: 0.55 };

export interface Sim {
  vl: number; r: number; // lateral velocity (to the left), yaw rate (left positive)
  gear: number; rpm: number; shiftT: number; manual: boolean; // gear: -1 reverse, 1..5
  steer: number; // the front wheels' angle (rad, left positive)
  pitch: number; pitchV: number; roll: number; rollV: number; heave: number; heaveV: number; // the body on its springs (rad, m)
  spin: number; // the wheels' angle (rad)
  ax: number; ay: number; // accelerations (m/s²), forward and left
  slip: number; // the worst tyre slip angle (rad) or a locked/spinning rear (1)
  abs: boolean; load: number; // ABS working this step; engine load 0..1
  acc: number; // the fixed-step accumulator (s)
  shifted: number; // gear changes so far (for the blip)
}
export const newSim = (gear = 1): Sim => ({ vl: 0, r: 0, gear, rpm: 850, shiftT: 0, manual: false, steer: 0, pitch: 0, pitchV: 0, roll: 0, rollV: 0, heave: 0, heaveV: 0, spin: 0, ax: 0, ay: 0, slip: 0, abs: false, load: 0, acc: 0, shifted: 0 });
/** throttle -1..1 (S: brake while rolling forward, then reverse), steer -1..1 (D right), handbrake; shift for manual; assist 0..1 (touch: 1). */
export type Controls = { throttle: number; steer: number; handbrake: boolean; shiftUp?: boolean; shiftDown?: boolean; assist?: number };

export const STEP = 1 / 120, G = 9.81, MPS_TO_MPH = 2.23694;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Engine torque at rpm (a fraction of peak): soft at idle, the peak near 4500, falling to the redline. */
export const torqueAt = (p: Params, rpm: number) => p.torque * clamp(0.55 + 0.45 * Math.sin(Math.PI * clamp((rpm - p.idle) / (0.75 * (p.redline - p.idle)), 0, 1) * 0.5) - Math.max(0, (rpm - 0.8 * p.redline) / (0.2 * p.redline)) * 0.25, 0, 1);
const ratio = (p: Params, gear: number) => (gear < 0 ? -3.2 : p.gears[gear - 1]) * p.final;

/** Steps the car by dt in fixed 1/120 s steps (any remainder waits for the next call). grip: the surface's μ multiplier;
 *  damage 0..1; bump: a vertical kick to the springs this frame (a kerb), m/s. Mutates c and s. */
export function stepVehicle(c: CarState, s: Sim, p: Params, ctl: Controls, dt: number, grip = 1, damage = 0, bump = 0) {
  s.heaveV += bump;
  s.acc += dt;
  while (s.acc >= STEP - 1e-9) { s.acc -= STEP; tick(c, s, p, ctl, grip, damage); }
}

function tick(c: CarState, s: Sim, p: Params, ctl: Controls, surf: number, damage: number) {
  const h = STEP, L = p.a + p.b, u = c.speed, au = Math.abs(u), assist = ctl.assist ?? 0.5;
  // ---- pedals and gears: S brakes while rolling forward, then selects reverse; W the other way round
  let thr = 0, brake = 0;
  if (s.gear > 0) { if (ctl.throttle >= 0) thr = ctl.throttle; else if (u > 0.6) brake = -ctl.throttle; else s.gear = -1; }
  else { if (ctl.throttle <= 0) thr = -ctl.throttle; else if (u < -0.6) brake = ctl.throttle; else s.gear = 1; }
  // ---- steering: the lock narrows with speed (keys and thumbs can't over-steer at 60 mph), damage pulls it to one side
  // the lock: narrower with speed, and never more than the tyres can take at this speed (keys and a thumb steer all or
  // nothing: full lock past the grip limit is what made the car slide about as if on ice). The handbrake lifts the cap.
  const gripLock = (0.85 * p.grip * surf * G * L) / Math.max(1, u * u);
  const lock = Math.min(p.maxSteer / (1 + (au / (19 - 4 * assist)) ** 2), ctl.handbrake ? p.maxSteer : gripLock);
  let want = -clamp(ctl.steer, -1, 1) * lock + damage * 0.04; // left positive
  // the assist: when the rear steps out (yaw rate past what the wheels ask for), steer into the slide a little
  const kin = (u * Math.tan(s.steer)) / L;
  if (au > 4 && !ctl.handbrake) want += clamp((kin - s.r) * 0.08 * assist, -0.15, 0.15);
  s.steer += clamp(want - s.steer, -6 * h, 6 * h); // the wheel turns at ~6 rad/s: crisp
  // ---- engine and gearbox
  const wheelRpm = (au / p.wheelR) * Math.abs(ratio(p, s.gear)) * (60 / (2 * Math.PI));
  s.rpm = clamp(Math.max(p.idle + thr * 1400 * (au < 4 ? 1 : 0), wheelRpm), p.idle, p.redline * 1.02);
  if (s.shiftT > 0) s.shiftT -= h;
  if (s.gear > 0 && s.shiftT <= 0) {
    const up = s.manual ? ctl.shiftUp : s.rpm > p.redline * 0.88 && thr > 0.1, down = s.manual ? ctl.shiftDown : s.rpm < p.redline * 0.32 && s.gear > 1;
    if (up && s.gear < p.gears.length) { s.gear++; s.shiftT = 0.22; s.shifted++; } else if (down && s.gear > 1) { s.gear--; s.shiftT = 0.15; s.shifted++; }
  }
  const limit = s.gear < 0 ? 6 : p.vmax * (1 - 0.35 * clamp(damage, 0, 1)); // reverse is slow; damage lowers the top speed
  let fDrive = 0;
  if (s.shiftT <= 0 && s.rpm < p.redline * 1.01 && au < limit) fDrive = (torqueAt(p, s.rpm) * thr * ratio(p, s.gear) * 0.88) / p.wheelR;
  const fEngineBrake = thr < 0.05 && s.gear !== 0 ? -Math.sign(u) * 1500 * (s.rpm / p.redline) : 0; // lift off: it slows (engine, tyres, air), it doesn't sail on
  s.load = clamp(thr * (s.shiftT > 0 ? 0.2 : 1), 0, 1);
  // ---- loads: weight shifts back under acceleration, forward under braking
  const mg = p.mass * G, dFz = (p.mass * s.ax * p.h) / L;
  const fzF = Math.max(0.15 * mg, (mg * p.b) / L - dFz), fzR = Math.max(0.15 * mg, (mg * p.a) / L + dFz);
  const mu = p.grip * surf * (1 - 0.06 * clamp(Math.abs(s.ay) / G, 0, 1.5)); // a little load sensitivity
  // ---- longitudinal forces per axle: drive (rear, or split), brakes (65/35, ABS keeps each just under lock), handbrake
  const drvF = p.drive === "awd" ? fDrive * 0.45 : 0, drvR = fDrive - drvF;
  let brkF = brake * p.brake * 0.65, brkR = brake * p.brake * 0.35;
  s.abs = false;
  if (brkF > mu * fzF * 0.95) { brkF = mu * fzF * 0.92; s.abs = true; }
  if (brkR > mu * fzR * 0.95) { brkR = mu * fzR * 0.92; s.abs = true; }
  const sgn = au > 0.05 ? Math.sign(u) : 0;
  const locked = ctl.handbrake && au > 0.5;
  let fxF = drvF - sgn * brkF, fxR = drvR - sgn * brkR + fEngineBrake;
  if (locked) fxR = -sgn * mu * fzR * 0.75; // a locked rear just slides
  // ---- lateral forces: slip angles, saturating tyres; the rear's grip shrinks with what it already spends driving (or locked)
  const uu = Math.max(au, 2.5);
  const aF = Math.atan2(s.vl + p.a * s.r, uu) * Math.sign(u || 1) - s.steer, aR = Math.atan2(s.vl - p.b * s.r, uu) * Math.sign(u || 1);
  const capF = mu * fzF, capR = mu * fzR * 1.08 * (locked ? 0.35 : 1); // a touch more grip at the back: a road car understeers gently, it doesn't swap ends
  let fyF = -capF * Math.tanh(p.k * aF), fyR = -capR * Math.tanh(p.k * aR);
  const circ = (fx: number, fy: number, cap: number) => { const m = Math.hypot(fx, fy); return m > cap ? cap / m : 1; };
  const kF = circ(fxF, fyF, capF), kR = circ(fxR, fyR, capR);
  fxF *= kF; fyF *= kF; if (!locked) { fxR *= kR; } fyR *= kR;
  s.slip = Math.max(Math.abs(aF), Math.abs(aR), locked ? 1 : 0, kR < 0.85 && thr > 0.5 ? 0.6 : 0);
  // ---- motion (the bicycle model), with resistance; at walking pace the lateral states are damped (no jitter at rest)
  const cs = Math.cos(s.steer), sn = Math.sin(s.steer);
  const fx = fxF * cs - fyF * sn + fxR - p.drag * u * au - p.roll * u, fy = fxF * sn + fyF * cs + fyR;
  s.ax = fx / p.mass; s.ay = fy / p.mass;
  let du = s.ax + s.vl * s.r, dvl = s.ay - u * s.r;
  const dr = (p.a * (fxF * sn + fyF * cs) - p.b * fyR) / p.iz;
  const newU = u + du * h;
  if (brake > 0 && Math.sign(newU) !== Math.sign(u) && au < 1.5) du = -u / h; // brakes stop the car, they don't reverse it
  if (thr === 0 && brake === 0 && au < 0.3) du = -u / h; // rolling to rest
  c.speed = u + du * h;
  s.vl += dvl * h; s.r += dr * h;
  if (au < 1.5) { const k = au / 1.5; s.vl *= 0.9 + 0.1 * k; s.r = s.r * k + ((u * Math.tan(s.steer)) / L) * (1 - k); }
  c.yaw += s.r * h;
  const fwx = -Math.sin(c.yaw), fwz = -Math.cos(c.yaw), lx = -Math.cos(c.yaw), lz = Math.sin(c.yaw);
  c.x += (fwx * c.speed + lx * s.vl + c.kx) * h; c.z += (fwz * c.speed + lz * s.vl + c.kz) * h;
  const kd = Math.exp(-h * 4.5); c.kx *= kd; c.kz *= kd;
  c.steer = -s.steer / p.maxSteer;
  // ---- the sprung body: pitch from acceleration, roll from cornering, bounce; spring + damper each
  const spring = (x: number, v: number, target: number, w: number, z: number) => v + (w * w * (target - x) - 2 * z * w * v) * h;
  // firm, well damped (a road car, not a boat): small pitch and roll that settle without wobbling
  s.pitchV = spring(s.pitch, s.pitchV, -clamp(s.ax, -12, 8) * 0.005, 15, 0.85); s.pitch += s.pitchV * h;
  s.rollV = spring(s.roll, s.rollV, clamp(s.ay, -12, 12) * 0.0045, 14, 0.8); s.roll += s.rollV * h;
  s.heaveV = spring(s.heave, s.heaveV, 0, 17, 0.75); s.heave += s.heaveV * h;
  s.spin += (u / p.wheelR) * h;
}

/** The gear for the HUD: R, N (stopped), 1..5. */
export const gearLabel = (s: Sim, speed: number) => (s.gear < 0 ? "R" : Math.abs(speed) < 0.2 && s.gear === 1 ? "N" : String(s.gear));
