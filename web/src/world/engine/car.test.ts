import { expect, it } from "vitest";
import * as THREE from "three";
import { CAR, MPH, bump, boundCar, collideCar, forward, newCar, stepCar } from "./car";

const run = (c: ReturnType<typeof newCar>, ctl: { throttle: number; steer: number; handbrake: boolean }, secs: number) => { for (let t = 0; t < secs; t += 1 / 60) stepCar(c, ctl, 1 / 60); };
const GAS = { throttle: 1, steer: 0, handbrake: false }, BRAKE = { throttle: -1, steer: 0, handbrake: false }, NONE = { throttle: 0, steer: 0, handbrake: false };

it("W accelerates forward (-z at yaw 0) and the speed is capped", () => {
  const c = newCar(0, 0, 0);
  run(c, GAS, 1);
  expect(c.speed).toBeGreaterThan(4);
  expect(c.z).toBeLessThan(-1); expect(Math.abs(c.x)).toBeLessThan(1e-6);
  run(c, GAS, 30);
  expect(c.speed).toBeLessThanOrEqual(CAR.max);
  expect(c.speed * MPH).toBeGreaterThan(40); // fast enough to get a speeding ticket
});

it("S brakes to a stop (never flipping straight into reverse), then reverses slowly; no pedal rolls to a stop", () => {
  const c = newCar(0, 0, 0);
  run(c, GAS, 3); const v = c.speed;
  stepCar(c, BRAKE, 1 / 60); expect(c.speed).toBeLessThan(v); expect(c.speed).toBeGreaterThan(0);
  run(c, BRAKE, 2); // stopped, then backing up
  expect(c.speed).toBeLessThan(0); expect(c.speed).toBeGreaterThanOrEqual(-CAR.maxRev);
  const d = newCar(0, 0, 0); run(d, GAS, 2); run(d, NONE, 10); expect(d.speed).toBe(0);
  const h = newCar(0, 0, 0); run(h, GAS, 3); run(h, { ...NONE, handbrake: true }, 1); expect(h.speed).toBeLessThan(2);
});

it("A/D steer (D turns right, toward +x), only when rolling; reversing steers the other way", () => {
  const still = newCar(0, 0, 0); run(still, { ...NONE, steer: 1 }, 1); expect(still.yaw).toBe(0);
  const c = newCar(0, 0, 0); run(c, { throttle: 1, steer: 1, handbrake: false }, 2);
  expect(c.yaw).toBeLessThan(-0.5); expect(c.x).toBeGreaterThan(0.5);
  const l = newCar(0, 0, 0); run(l, { throttle: 1, steer: -1, handbrake: false }, 2); expect(l.yaw).toBeGreaterThan(0.5);
  const r = newCar(0, 0, 0); run(r, { throttle: -1, steer: 1, handbrake: false }, 2); expect(r.yaw).toBeGreaterThan(0);
  expect(forward(Math.PI / 2)[0]).toBeCloseTo(-1);
});

it("a wall stops the car outside it with a little bounce; the bounds scrub its speed", () => {
  const wall = new THREE.Box3(new THREE.Vector3(-5, 0, -10), new THREE.Vector3(5, 8, -6));
  const c = newCar(0, 0, 0);
  for (let t = 0; t < 4; t += 1 / 60) { stepCar(c, GAS, 1 / 60); collideCar(c, [wall]); }
  expect(c.z - CAR.half).toBeGreaterThan(-6 - 0.15); // the bumper at the wall, not through it
  expect(c.speed).toBeLessThan(3);
  const b = newCar(100, 0, 0); b.speed = 10;
  expect(boundCar(b, { minX: -50, maxX: 50, minZ: -50, maxZ: 50 })).toBe(true);
  expect(b.x).toBe(50); expect(b.speed).toBeCloseTo(3);
});

it("a bump jolts both cars apart (harder when faster), halves their speed, and needs contact", () => {
  const a = newCar(0, 0, 0), b = newCar(0, -3.5, 0); a.speed = 10; b.speed = 0; // a rear-ends b
  expect(bump(a, b)).toBeGreaterThan(5);
  expect(b.kz).toBeLessThan(0); expect(a.kz).toBeGreaterThan(0); // b shoved ahead (-z), a knocked back
  expect(a.speed).toBe(5);
  const far = newCar(0, -10, 0); expect(bump(newCar(0, 0, 0), far)).toBe(0);
  const slow = newCar(0, 0, 0), s2 = newCar(0, -3.5, 0); slow.speed = 1;
  const j = bump(slow, s2); expect(j).toBeGreaterThan(0); expect(j).toBeLessThan(5); // still a jolt, a soft one
});
