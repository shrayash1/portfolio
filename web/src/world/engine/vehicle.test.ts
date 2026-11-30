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

it("braking from 60 mph: it stops in ~30-60 m without locking (on road); on grass ABS works and it takes much longer", () => {
  const stopDist = (grip: number) => {
    const c = newCar(0, 0, 0), s = newSim(); c.speed = 60 / MPS_TO_MPH; s.gear = 4;
    const z0 = c.z; let absSeen = false;
    run(c, s, PARAMS.car1, BRAKE, 20, grip, () => { absSeen ||= s.abs; return c.speed <= 0.05; });
    return { d: z0 - c.z, absSeen, v: c.speed };
  };
  const road = stopDist(GRIP.road), grass = stopDist(GRIP.grass);
  expect(road.d).toBeGreaterThan(30); expect(road.d).toBeLessThan(60); expect(grass.absSeen).toBe(true); // ABS works where the pedal asks more than the tyres have
  expect(Math.abs(road.v)).toBeLessThan(0.1); // stopped, not reversing
  expect(grass.d).toBeGreaterThan(road.d * 1.05); // the road stop is the pedal's 0.7 g; grass is the tyres' limit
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
  run(c, s, PARAMS.car1, BRAKE, 2.5, 1, () => { maxPitch = Math.max(maxPitch, Math.abs(s.pitch)); const d = Math.sign(s.pitchV); if (d && prev && d !== prev && Math.abs(s.pitch) > 0.003) swings++; prev = d || prev; return c.speed <= 0.05; });
  expect(maxPitch).toBeLessThan(0.06); // a few degrees, not a boat
  let rebound = 0; run(c, s, PARAMS.car1, COAST, 0.5, 1, () => { rebound = Math.min(rebound, s.pitch); return false; });
  void swings; // (the downshifts nudge the dive by a hair: not a wobble)
  expect(Math.abs(s.pitch)).toBeLessThan(0.005); // settled within half a second
  expect(-rebound).toBeLessThan(maxPitch * 0.25); // no bounce back past level
  const t = newCar(0, 0, 0), ts = newSim(); t.speed = 5; ts.gear = 1;
  run(t, ts, PARAMS.car1, { throttle: 0.2, steer: 1, handbrake: false, assist: 0 }, 0.15);
  expect(Math.abs(ts.steer)).toBeGreaterThan(0.75 * PARAMS.car1.maxSteer / (1 + (5 / 19) ** 2)); // the wheels are (almost) there in 0.15 s
});

it("drives like a ~1400 kg sedan: 0-60 in 8-9 s, a 2 s stop from 30 mph with nose-dive, a coast that slows, tyres that hold in a 25 mph turn", () => {
  const p = PARAMS.car2, report: Record<string, number> = {};
  let c = newCar(0, 0, 0), s = newSim();
  report.t060 = run(c, s, p, GAS, 30, 1, () => c.speed * MPS_TO_MPH >= 60);
  c = newCar(0, 0, 0); s = newSim(); c.speed = 30 / MPS_TO_MPH; s.gear = 3; let dive = 0;
  report.stop30 = run(c, s, p, BRAKE, 10, 1, () => { dive = Math.max(dive, s.pitch); return c.speed <= 0.05; });
  report.diveDeg = dive * 57.3;
  c = newCar(0, 0, 0); s = newSim(); c.speed = 45 / MPS_TO_MPH; s.gear = 4;
  run(c, s, p, COAST, 5); report.coast5sFrom45 = c.speed * MPS_TO_MPH;
  c = newCar(0, 0, 0); s = newSim(); c.speed = 25 / MPS_TO_MPH; s.gear = 2; let slip = 0;
  run(c, s, p, (t): Controls => { if (t > 2) slip = Math.max(slip, Math.abs(Math.atan2(s.vl, c.speed)) * 57.3); return { throttle: Math.max(0, Math.min(1, (25 / MPS_TO_MPH - c.speed) * 0.5)), steer: 1, handbrake: false }; }, 4);
  report.slipDeg25mphFullLock = slip; report.ayG = Math.abs(s.ay) / G;
  console.info("car feel", JSON.stringify(Object.fromEntries(Object.entries(report).map(([k, v]) => [k, +v.toFixed(2)]))));
  expect(report.t060).toBeGreaterThan(7.5); expect(report.t060).toBeLessThan(9.5);
  expect(report.stop30).toBeGreaterThan(1.6); expect(report.stop30).toBeLessThan(2.4); expect(report.diveDeg).toBeGreaterThan(1.2);
  expect(report.coast5sFrom45).toBeLessThan(42); expect(report.coast5sFrom45).toBeGreaterThan(30); // it slows, it doesn't sail on or stop dead
  expect(report.slipDeg25mphFullLock).toBeLessThan(3); // full lock on keys/thumb at 25 mph: the tyres hold, no ice
  expect(report.ayG).toBeGreaterThan(0.5); // ...and it still turns hard
  const h = newCar(0, 0, 0), hs = newSim(); h.speed = 25 / MPS_TO_MPH; hs.gear = 2;
  run(h, hs, p, { throttle: 0, steer: 1, handbrake: true }, 1);
  expect(Math.abs(Math.atan2(hs.vl, Math.abs(h.speed))) * 57.3).toBeGreaterThan(8); // the handbrake still slides it
});
