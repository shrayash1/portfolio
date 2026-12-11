import { expect, it } from "vitest";
import { stepVehicle, newSim, PARAMS, MPS_TO_MPH, gearLabel, paramsFor, type Controls, type Params } from "./vehicle";
import { newCar } from "./car";

const DT = 1 / 60;
const run = (c: ReturnType<typeof newCar>, s: ReturnType<typeof newSim>, p: Params, ctl: Controls | ((t: number) => Controls), secs: number, grip = 1, stop?: () => boolean) => {
  let t = 0;
  for (; t < secs; t += DT) { stepVehicle(c, s, p, typeof ctl === "function" ? ctl(t) : ctl, DT, grip); if (stop?.()) break; }
  return t;
};
const GAS: Controls = { throttle: 1, steer: 0, handbrake: false }, BRAKE: Controls = { throttle: -1, steer: 0, handbrake: false }, COAST: Controls = { throttle: 0, steer: 0, handbrake: false };
const deg = (s: ReturnType<typeof newSim>, u: number) => Math.abs(Math.atan2(s.vl, Math.max(Math.abs(u), 0.5))) * 57.3;

it("arcade numbers: 0-50 mph in ~5 s, a ~55 mph top speed, strong brakes, a gentle coast", () => {
  const p = PARAMS.car1, report: Record<string, number> = {};
  let c = newCar(0, 0, 0), s = newSim();
  report.t055 = run(c, s, p, GAS, 20, 1, () => c.speed * MPS_TO_MPH >= 50);
  c = newCar(0, 0, 0); s = newSim(); run(c, s, p, GAS, 25); report.topMph = c.speed * MPS_TO_MPH;
  c = newCar(0, 0, 0); s = newSim(); c.speed = 30 / MPS_TO_MPH; report.stop30 = run(c, s, p, BRAKE, 5, 1, () => c.speed <= 0.05);
  c = newCar(0, 0, 0); s = newSim(); c.speed = 45 / MPS_TO_MPH; run(c, s, p, COAST, 5); report.coast5sFrom45 = c.speed * MPS_TO_MPH;
  console.info("arcade car", JSON.stringify(Object.fromEntries(Object.entries(report).map(([k, v]) => [k, +v.toFixed(2)]))));
  expect(report.t055).toBeGreaterThan(3.5); expect(report.t055).toBeLessThan(6);
  expect(report.topMph).toBeGreaterThan(53); expect(report.topMph).toBeLessThan(57);
  expect(report.stop30).toBeLessThan(1.4);
  expect(report.coast5sFrom45).toBeGreaterThan(28); expect(report.coast5sFrom45).toBeLessThan(43);
});

it("it goes where it points: under 2° of sideways slip in a full-lock 25 mph turn, and it still turns hard", () => {
  const c = newCar(0, 0, 0), s = newSim(); c.speed = 25 / MPS_TO_MPH;
  let slip = 0;
  run(c, s, PARAMS.car1, (t): Controls => { if (t > 0.5) slip = Math.max(slip, deg(s, c.speed)); return { throttle: Math.max(0, Math.min(1, (25 / MPS_TO_MPH - c.speed) * 0.5)), steer: 1, handbrake: false }; }, 4);
  expect(slip).toBeLessThan(2);
  expect(Math.abs(s.ay)).toBeGreaterThan(4); // a proper turn
  expect(c.yaw).toBeLessThan(-1); // D turns right (yaw falls)
});

it("reversing: S from a stop backs it straight up at ~10 mph with no sideways drift; steering is mirrored like a real car", () => {
  const c = newCar(0, 0, 0), s = newSim();
  run(c, s, PARAMS.car1, BRAKE, 3);
  expect(c.speed * MPS_TO_MPH).toBeLessThan(-8.5); expect(c.speed * MPS_TO_MPH).toBeGreaterThan(-10.5);
  expect(c.z).toBeGreaterThan(5); expect(Math.abs(c.x)).toBeLessThan(0.1); // straight back (+z), no drift
  expect(gearLabel(s, c.speed)).toBe("R");
  const f = newCar(0, 0, 0), fs = newSim(); f.speed = 4; run(f, fs, PARAMS.car1, { throttle: 0.3, steer: 1, handbrake: false }, 1);
  const r = newCar(0, 0, 0), rs = newSim(); r.speed = -4; rs.gear = -1;
  let lat = 0; run(r, rs, PARAMS.car1, (): Controls => { lat = Math.max(lat, Math.abs(rs.vl)); return { throttle: -0.3, steer: 1, handbrake: false }; }, 1);
  expect(Math.sign(r.yaw)).toBe(-Math.sign(f.yaw)); // backing with the wheel right swings the nose the other way
  expect(lat).toBeLessThan(0.05); // and no sideways slide while doing it
});

it("the turn rate scales with speed: tight at a crawl, smooth when fast; no spin-out at full lock and full speed", () => {
  const radius = (v: number) => { const c = newCar(0, 0, 0), s = newSim(); c.speed = v; run(c, s, PARAMS.car1, { throttle: 0.2, steer: 1, handbrake: false }, 1); return Math.abs(c.speed / s.r); };
  expect(radius(4)).toBeLessThan(8); expect(radius(22)).toBeGreaterThan(radius(4) * 3);
  const c = newCar(0, 0, 0), s = newSim(); c.speed = 24;
  let slip = 0; run(c, s, PARAMS.car1, (): Controls => { slip = Math.max(slip, deg(s, c.speed)); return { throttle: 1, steer: 1, handbrake: false }; }, 3);
  expect(slip).toBeLessThan(5); expect(c.speed).toBeGreaterThan(18); // a little slide at the limit, never a spin
});

it("the handbrake lets the back step out (a drift) and the slide recovers by itself when you let go", () => {
  const c = newCar(0, 0, 0), s = newSim(); c.speed = 18;
  let slip = 0; run(c, s, PARAMS.car1, (): Controls => { slip = Math.max(slip, deg(s, c.speed)); return { throttle: 0.5, steer: 1, handbrake: true }; }, 0.8);
  expect(slip).toBeGreaterThan(8); expect(s.slip).toBeGreaterThan(0.2);
  run(c, s, PARAMS.car1, { throttle: 0.5, steer: 0, handbrake: false }, 1);
  expect(deg(s, c.speed)).toBeLessThan(2);
});

it("cosmetic springs: a small dip under braking that settles; gears and revs climb; deterministic however the frames are cut", () => {
  const c = newCar(0, 0, 0), s = newSim(); c.speed = 20; s.gear = 3;
  let dip = 0; run(c, s, PARAMS.car1, BRAKE, 2, 1, () => { dip = Math.max(dip, s.pitch); return c.speed <= 0.05; });
  expect(dip).toBeGreaterThan(0.01); expect(dip).toBeLessThan(0.06);
  run(c, s, PARAMS.car1, COAST, 0.6); expect(Math.abs(s.pitch)).toBeLessThan(0.005);
  const g = newCar(0, 0, 0), gs = newSim(), seen = new Set<number>(); run(g, gs, PARAMS.car1, GAS, 8, 1, () => { seen.add(gs.gear); return false; });
  expect(Math.max(...seen)).toBeGreaterThanOrEqual(3);
  const go = (dt: number) => { const a = newCar(0, 0, 0), sa = newSim(), n = Math.round(4 / dt); for (let k = 0; k < n; k++) { const ms = Math.round(k * dt * 1000); stepVehicle(a, sa, PARAMS.car2, { throttle: 1, steer: ms >= 2000 ? 0.5 : 0, handbrake: ms >= 3000 }, dt); } return { a, sa }; };
  const x = go(1 / 60), y = go(1 / 60), z = go(1 / 30);
  expect(x).toEqual(y); expect(z.a.x).toBeCloseTo(x.a.x, 5); expect(z.a.z).toBeCloseTo(x.a.z, 5);
});

it("damage lowers the top speed and pulls the steering; the models differ; grass grips less", () => {
  const top = (damage: number) => { const c = newCar(0, 0, 0), s = newSim(); for (let t = 0; t < 30; t += DT) stepVehicle(c, s, PARAMS.car1, GAS, DT, 1, damage); return c; };
  const ok = top(0), hurt = top(1);
  expect(hurt.speed).toBeLessThan(ok.speed * 0.8); expect(Math.abs(hurt.x)).toBeGreaterThan(Math.abs(ok.x) + 1);
  expect(paramsFor(2)).toBe(PARAMS.truck); expect(paramsFor(0, true)).toBe(PARAMS.police);
  expect(PARAMS.police.vmax).toBeGreaterThan(PARAMS.car1.vmax); expect(PARAMS.truck.maxSteer).toBeLessThan(PARAMS.car1.maxSteer);
  const t = (grip: number) => { const c = newCar(0, 0, 0), s = newSim(); return run(c, s, PARAMS.car1, GAS, 20, grip, () => c.speed >= 20); };
  expect(t(0.7)).toBeGreaterThan(t(1));
});

it("power curve: the push is strong at low speed and fades toward the top speed", () => {
  const push = (v: number) => { const c = newCar(0, 0, 0), s = newSim(); c.speed = v; stepVehicle(c, s, PARAMS.car1, GAS, 1 / 120); return s.ax; };
  expect(push(2)).toBeGreaterThan(push(12)); expect(push(12)).toBeGreaterThan(push(20) * 1.5); expect(push(22)).toBeGreaterThan(0.2);
});

it("grip: low speed has no slip; at speed full lock understeers (turns less than the wheels ask) and slides briefly, then recovers", () => {
  const lat = (v: number) => { const c = newCar(0, 0, 0), s = newSim(); c.speed = v; let slip = 0;
    run(c, s, PARAMS.car1, (): Controls => { slip = Math.max(slip, deg(s, c.speed)); return { throttle: 0.3, steer: 1, handbrake: false }; }, 2); return { slip, ay: Math.abs(s.ay), r: Math.abs(s.r), s, c }; };
  const lo = lat(6), hi = lat(22);
  expect(lo.slip).toBeLessThan(0.5);
  expect(hi.slip).toBeGreaterThan(1); expect(hi.ay).toBeLessThanOrEqual(PARAMS.car1.latG * 1.3); // held near the tyres' limit (the yaw includes the slide)
  expect(hi.r).toBeLessThan(22 * Math.tan(0.6 / (1 + (22 / 8.5) ** 1.5)) / PARAMS.car1.wheelbase); // less than the wheels' angle asks
  run(hi.c, hi.s, PARAMS.car1, { throttle: 0.3, steer: 0, handbrake: false }, 1.2);
  expect(deg(hi.s, hi.c.speed)).toBeLessThan(2);
});

it("body motion follows the physics: nose dips braking, squats on the gas, leans out of a turn; the wheels' state is untouched", () => {
  let c = newCar(0, 0, 0), s = newSim(); c.speed = 15; let minP = 9, maxP = -9;
  run(c, s, PARAMS.car1, BRAKE, 0.5, 1, () => { maxP = Math.max(maxP, s.pitch); return false; });
  expect(maxP).toBeGreaterThan(0.015); // pitch > 0 = nose down (drawPlayerCar rotates -pitch)
  c = newCar(0, 0, 0); s = newSim(); run(c, s, PARAMS.car1, GAS, 0.5, 1, () => { minP = Math.min(minP, s.pitch); return false; });
  expect(minP).toBeLessThan(-0.005);
  c = newCar(0, 0, 0); s = newSim(); c.speed = 15; run(c, s, PARAMS.car1, { throttle: 0.4, steer: 1, handbrake: false }, 1); // right turn: ay < 0
  expect(s.ay).toBeLessThan(0); expect(s.roll).toBeLessThan(-0.01); expect(Math.abs(s.roll)).toBeLessThan(0.07);
});
