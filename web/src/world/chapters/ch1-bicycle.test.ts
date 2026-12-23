import { expect, it } from "vitest";
import * as THREE from "three";
import { newCar } from "../engine/car";
import { rideStep, makeBicycles, BICYCLE_MAX } from "./ch1-bicycle";

const B = { minX: -10, maxX: 10, minZ: -100, maxZ: 20 };
const GO = { throttle: 1, steer: 0, brake: false, horn: false };

it("the bicycle: full tilt tops out at a bicycle's pace, heading -z; a wall stops it; a pole nudges it aside", () => {
  const c = newCar(0, 0, 0);
  for (let i = 0; i < 600; i++) rideStep(c, GO, 1 / 60, [], [], B);
  expect(c.speed).toBeCloseTo(BICYCLE_MAX, 1); expect(c.z).toBeLessThan(-30);
  const w = newCar(0, 0, 0), wall = new THREE.Box3(new THREE.Vector3(-5, 0, -6), new THREE.Vector3(5, 2, -5));
  let hit = false; for (let i = 0; i < 300; i++) hit = rideStep(w, GO, 1 / 60, [wall], [], B) || hit;
  expect(hit).toBe(true); expect(w.z).toBeGreaterThan(-5);
  const p = newCar(0, 0, 0); let nudged = false;
  for (let i = 0; i < 120; i++) nudged = rideStep(p, GO, 1 / 60, [], [{ x: 0, z: -4, r: 0.2 }], B) || nudged;
  expect(nudged).toBe(true);
});

it("however many bicycles: two draw calls, each in its place and its paint", () => {
  const scene = new THREE.Scene(), all = makeBicycles(scene, [[1, 2, 0, 0xff0000], [-3, 4, 0, 0x0000ff], [5, 6, 0, 0x00ff00]]), meshes: THREE.InstancedMesh[] = [];
  scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.InstancedMesh); });
  expect(all).toHaveLength(3); expect(meshes.map((m) => m.count)).toEqual([3, 3]);
  const m = new THREE.Matrix4(), c = new THREE.Color(); meshes[0].getMatrixAt(1, m); meshes[0].getColorAt(1, c);
  expect([m.elements[12], m.elements[14], c.getHex()]).toEqual([-3, 4, 0x0000ff]);
});
