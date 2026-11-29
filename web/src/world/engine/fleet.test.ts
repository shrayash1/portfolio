import { expect, it } from "vitest";
import * as THREE from "three";
import { Fleet, exitSpot, driverDoor } from "./fleet";
import { makeLoop } from "./traffic";
import { newCar, forward } from "./car";

const loop = makeLoop([[-60, -60], [60, -60], [60, 60], [-60, 60]], 2.5);
let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

it("nearest car: the closest one in reach that you aren't already driving", () => {
  const f = new Fleet([loop]);
  const a = f.park(0, 0, 0), b = f.park(5, 0, 0);
  expect(f.nearest(1, 0)).toBe(a); expect(f.nearest(4, 0)).toBe(b);
  expect(f.nearest(20, 0)).toBeNull();
  f.take(a); expect(f.nearest(1, 0)).toBeNull(); // b is 4 m away: out of reach; a is yours
  expect(f.nearest(2.5, 0)).toBe(b);
});

it("taking an AI car: it stops and leaves the traffic, and its driver steps out at the door; a parked car has no driver", () => {
  const f = new Fleet([loop]);
  const v = f.addAi(loop, 30), p = f.park(0, 0, 0);
  expect(f.traffic).toHaveLength(1);
  const w = f.take(v)!;
  expect(v.ai).toBeNull(); expect(v.driven).toBe(true); expect(v.body.speed).toBe(0);
  expect(f.traffic).toHaveLength(0);
  const [dx, dz] = driverDoor(v.body, 1.3); expect(w.x).toBeCloseTo(dx); expect(w.z).toBeCloseTo(dz);
  const [fx, fz] = forward(v.body.yaw); expect(w.dx * -fz + w.dz * fx).toBeCloseTo(1); // off to the right: the kerb side
  expect(f.take(p)).toBeNull();
  const x = v.body.x; f.leave(v); f.step([], 0, 1); expect(v.body.x).toBe(x); // left: it stays parked, out of the traffic
  expect(v.driven).toBe(false); expect(v.ai).toBeNull();
});

it("getting out: on the driver's side when it's clear, else another side; never in a wall, a car or off the map", () => {
  const c = newCar(0, 0, 0), B = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 }; // facing -z: the driver's side is -x
  expect(exitSpot(c, [], B)![0]).toBeLessThan(-1.5);
  const wall = new THREE.Box3(new THREE.Vector3(-4, 0, -3), new THREE.Vector3(-1.2, 4, 3));
  const s = exitSpot(c, [wall], B)!; expect(s[0]).toBeGreaterThan(1.5); // the other side
  const blocked = [wall, new THREE.Box3(new THREE.Vector3(1.2, 0, -3), new THREE.Vector3(4, 4, 3))];
  const back = exitSpot(c, blocked, B)!; expect(back[1]).toBeGreaterThan(3); // out the back
  expect(exitSpot(newCar(-49.5, 0, 0), [], B)![0]).toBeGreaterThan(-49.5); // not off the map
  const other = newCar(-1.8, 0, 0); expect(exitSpot(c, [], B, [c, other])![0]).toBeGreaterThan(0); // a car parked alongside
  expect(exitSpot(c, [new THREE.Box3(new THREE.Vector3(-9, 0, -9), new THREE.Vector3(9, 4, 9))], B)).toBeNull();
});

it("traffic is topped up off-screen to its size, clear of other cars; abandoned cars past the cap go (far ones)", () => {
  const f = new Fleet([loop], 6), me = { x: 0, z: -57.5 };
  f.respawn(4, me, rnd);
  expect(f.traffic).toHaveLength(4);
  for (const v of f.traffic) expect(Math.hypot(v.body.x - me.x, v.body.z - me.z)).toBeGreaterThan(45);
  for (const a of f.cars) for (const b of f.cars) if (a !== b) expect(Math.hypot(a.body.x - b.body.x, a.body.z - b.body.z)).toBeGreaterThan(10);
  f.take(f.traffic[0]); f.respawn(4, me, rnd); expect(f.traffic).toHaveLength(4); // the one you took is replaced
  f.park(55, 55, 0); f.park(-55, 55, 0); f.respawn(4, me, rnd);
  expect(f.cars.length).toBeLessThanOrEqual(6); expect(f.cars.filter((v) => v.driven)).toHaveLength(1); // never the one you're in
});
