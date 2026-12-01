import { expect, it } from "vitest";
import * as THREE from "three";
import { newCar } from "../engine/car";
import { rideStep, SCOOTER_MAX } from "./ch1-scooter";

const B = { minX: -10, maxX: 10, minZ: -100, maxZ: 20 };
const GO = { throttle: 1, steer: 0, brake: false, horn: false };

it("the scooter: full throttle tops out at a scooter's pace, heading -z; a wall stops it; a pole nudges it aside", () => {
  const c = newCar(0, 0, 0);
  for (let i = 0; i < 600; i++) rideStep(c, GO, 1 / 60, [], [], B);
  expect(c.speed).toBeCloseTo(SCOOTER_MAX, 1); expect(c.z).toBeLessThan(-30);
  const w = newCar(0, 0, 0), wall = new THREE.Box3(new THREE.Vector3(-5, 0, -6), new THREE.Vector3(5, 2, -5));
  let hit = false; for (let i = 0; i < 300; i++) hit = rideStep(w, GO, 1 / 60, [wall], [], B) || hit;
  expect(hit).toBe(true); expect(w.z).toBeGreaterThan(-5);
  const p = newCar(0, 0, 0); let nudged = false;
  for (let i = 0; i < 120; i++) nudged = rideStep(p, GO, 1 / 60, [], [{ x: 0, z: -4, r: 0.2 }], B) || nudged;
  expect(nudged).toBe(true);
});
