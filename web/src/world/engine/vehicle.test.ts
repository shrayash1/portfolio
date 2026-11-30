import { expect, it } from "vitest";
import { stepVehicle, newSim, PARAMS, GRIP, G, MPS_TO_MPH, gearLabel, paramsFor, type Controls, type Params } from "./vehicle";
import { newCar } from "./car";

const DT = 1 / 60;
const run = (c: ReturnType<typeof newCar>, s: ReturnType<typeof newSim>, p: Params, ctl: Controls | ((t: number) => Controls), secs: number, grip = 1, stop?: () => boolean) => {
  let t = 0;
  for (; t < secs; t += DT) { stepVehicle(c, s, p, typeof ctl === "function" ? ctl(t) : ctl, DT, grip); if (stop?.()) break; }
  return t;
};
const GAS: Controls = { throttle: 1, steer: 0, handbrake: false }, BRAKE: Controls = { throttle: -1, steer: 0, handbrake: false }, COAST: Controls = { throttle: 0, steer: 0, handbrake: false };

it("0-60 mph in a plausible time (a light hatch ~6-12 s; the heavy truck is no slouch either)", () => {
  for (const p of [PARAMS.car1, PARAMS.car2, PARAMS.truck]) {
    const c = newCar(0, 0, 0), s = newSim();
    const t = run(c, s, p, GAS, 30, 1, () => c.speed * MPS_TO_MPH >= 60);
    expect(t).toBeGreaterThan(5); expect(t).toBeLessThan(13);
    expect(c.z).toBeLessThan(-30); expect(Math.abs(c.x)).toBeLessThan(0.5); // straight ahead (-z)
  }
});

it("braking from 60 mph: ABS stops it in ~30-60 m without locking (on road); grass takes much longer", () => {
  const stopDist = (grip: number) => {
    const c = newCar(0, 0, 0), s = newSim(); c.speed = 60 / MPS_TO_MPH; s.gear = 4;
    const z0 = c.z; let absSeen = false;
    run(c, s, PARAMS.car1, BRAKE, 20, grip, () => { absSeen ||= s.abs; return c.speed <= 0.05; });
    return { d: z0 - c.z, absSeen, v: c.speed };
  };
  const road = stopDist(GRIP.road), grass = stopDist(GRIP.grass);
  expect(road.d).toBeGreaterThan(30); expect(road.d).toBeLessThan(60); expect(road.absSeen).toBe(true);
  expect(Math.abs(road.v)).toBeLessThan(0.1); // stopped, not reversing
  expect(grass.d).toBeGreaterThan(road.d * 1.4);
});

it("steady cornering tops out near the tyres' limit (μ·g), and less grip corners slower", () => {
  const corner = (grip: number) => {
    const c = newCar(0, 0, 0), s = newSim(); c.speed = 18; s.gear = 3;
    run(c, s, PARAMS.car1, (): Controls => ({ throttle: Math.max(0, Math.min(1, (18 - c.speed) * 0.6)), steer: 1, handbrake: false, assist: 0 }), 5, grip);
    return Math.abs(s.ay);
  };
  const ay = corner(1);
  expect(ay).toBeGreaterThan(0.6 * G); expect(ay).toBeLessThan(1.12 * G * PARAMS.car1.grip);
  expect(corner(GRIP.grass)).toBeLessThan(ay * 0.8);
});

it("the handbrake locks the rear: it slides (big rear slip) and the car rotates past what the wheels ask", () => {
  const c = newCar(0, 0, 0), s = newSim(); c.speed = 16; s.gear = 3;
  run(c, s, PARAMS.car1, { throttle: 0, steer: 0.6, handbrake: true, assist: 0 }, 0.8);
  const aR = Math.atan2(s.vl - PARAMS.car1.b * s.r, Math.abs(c.speed));
  expect(Math.abs(aR)).toBeGreaterThan(0.12); expect(s.slip).toBeGreaterThanOrEqual(1);
  const plain = newCar(0, 0, 0), ps = newSim(); plain.speed = 16; ps.gear = 3;
  run(plain, ps, PARAMS.car1, { throttle: 0, steer: 0.6, handbrake: false, assist: 0 }, 0.8);
  expect(Math.abs(c.yaw)).toBeGreaterThan(Math.abs(plain.yaw)); // it swings round further
});

it("the gearbox shifts up as it gathers speed and back down braking; R when backing up; manual shifts on command", () => {
  const c = newCar(0, 0, 0), s = newSim(), seen = new Set<number>();
  run(c, s, PARAMS.car1, GAS, 25, 1, () => { seen.add(s.gear); return false; });
  expect(Math.max(...seen)).toBeGreaterThanOrEqual(4); expect([...seen].sort()).toEqual([...seen].sort()); expect(seen.has(2)).toBe(true);
  run(c, s, PARAMS.car1, BRAKE, 20, 1, () => c.speed < 3);
  expect(s.gear).toBeLessThanOrEqual(2);
  run(c, s, PARAMS.car1, BRAKE, 4);
  expect(s.gear).toBe(-1); expect(c.speed).toBeLessThan(0); expect(c.speed).toBeGreaterThan(-6.5); expect(gearLabel(s, c.speed)).toBe("R");
  const m = newCar(0, 0, 0), ms = newSim(); ms.manual = true;
  run(m, ms, PARAMS.car1, GAS, 6); expect(ms.gear).toBe(1); // stays in 1st (it hits the limiter)
  stepVehicle(m, ms, PARAMS.car1, { ...GAS, shiftUp: true }, DT); expect(ms.gear).toBe(2);
});

it("the body pitches under braking, rolls in a turn, and settles back on its springs", () => {
  const c = newCar(0, 0, 0), s = newSim(); c.speed = 20; s.gear = 3;
  let maxPitch = 0;
  run(c, s, PARAMS.car1, BRAKE, 0.6, 1, () => { maxPitch = Math.max(maxPitch, s.pitch); return false; });
  expect(maxPitch).toBeGreaterThan(0.02); // the nose dives
  run(c, s, PARAMS.car1, COAST, 3);
  expect(Math.abs(s.pitch)).toBeLessThan(0.003); expect(Math.abs(s.pitchV)).toBeLessThan(0.01);
  stepVehicle(c, s, PARAMS.car1, COAST, DT, 1, 0, 0.6); // a kerb
  run(c, s, PARAMS.car1, COAST, 2.5); expect(Math.abs(s.heave)).toBeLessThan(0.003);
});

it("deterministic at a fixed step: the same inputs give the same car, however the frames are chunked", () => {
  const go = (dt: number) => { const c = newCar(0, 0, 0), s = newSim(), n = Math.round(4 / dt); for (let k = 0; k < n; k++) { const ms = Math.round(k * dt * 1000); stepVehicle(c, s, PARAMS.car2, { throttle: 1, steer: ms >= 2000 ? 0.5 : 0, handbrake: ms >= 3000 }, dt); } return { c, s }; };
  const a = go(1 / 60), b = go(1 / 60), q = go(1 / 30);
  expect(a).toEqual(b);
  expect(q.c.x).toBeCloseTo(a.c.x, 6); expect(q.c.z).toBeCloseTo(a.c.z, 6); expect(q.c.yaw).toBeCloseTo(a.c.yaw, 6);
});

it("damage pulls the steering and lowers the top speed; each model has its own mass, power and grip", () => {
  const top = (damage: number) => { const c = newCar(0, 0, 0), s = newSim(); for (let t = 0; t < 60; t += DT) stepVehicle(c, s, PARAMS.car1, GAS, DT, 1, damage); return { v: c.speed, x: c.x }; };
  const ok = top(0), hurt = top(1);
  expect(hurt.v).toBeLessThan(ok.v * 0.8); expect(Math.abs(hurt.x)).toBeGreaterThan(Math.abs(ok.x) + 1);
  expect(paramsFor(2)).toBe(PARAMS.truck); expect(paramsFor(0, true)).toBe(PARAMS.police);
  expect(new Set([PARAMS.car1.mass, PARAMS.car2.mass, PARAMS.truck.mass, PARAMS.police.mass]).size).toBe(4);
  expect(PARAMS.police.grip).toBeGreaterThan(PARAMS.car1.grip);
});

it("planted, not floaty: firm springs (small pitch that settles fast, no wobble), crisp steering", () => {
  const c = newCar(0, 0, 0), s = newSim(); c.speed = 20; s.gear = 3;
  let maxPitch = 0, swings = 0, prev = 0;
  run(c, s, PARAMS.car1, BRAKE, 2.5, 1, () => { maxPitch = Math.max(maxPitch, Math.abs(s.pitch)); const d = Math.sign(s.pitchV); if (d && prev && d !== prev) swings++; prev = d || prev; return c.speed <= 0.05; });
  expect(maxPitch).toBeLessThan(0.06); // a few degrees, not a boat
  run(c, s, PARAMS.car1, COAST, 0.5);
  expect(Math.abs(s.pitch)).toBeLessThan(0.005); expect(swings).toBeLessThanOrEqual(3); // settled within half a second
  const t = newCar(0, 0, 0), ts = newSim(); t.speed = 5; ts.gear = 1;
  run(t, ts, PARAMS.car1, { throttle: 0.2, steer: 1, handbrake: false, assist: 0 }, 0.15);
  expect(Math.abs(ts.steer)).toBeGreaterThan(0.75 * PARAMS.car1.maxSteer / (1 + (5 / 19) ** 2)); // the wheels are (almost) there in 0.15 s
});
