// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { buildStreet, WALK } from "./ch1-street";

// jsdom has no 2D canvas: a context whose every call is a no-op is enough to build the street's geometry
const noop: unknown = new Proxy(() => noop, { get: (_t, k) => (k === "canvas" ? document.createElement("canvas") : noop), apply: () => noop });
vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => noop as CanvasRenderingContext2D);

const scene = new THREE.Scene(), street = buildStreet(scene);
const meshes: THREE.Mesh[] = []; scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
const inBox = (b: THREE.Box3, x: number, z: number, pad: number) => x > b.min.x - pad && x < b.max.x + pad && z > b.min.z - pad && z < b.max.z + pad;

it("no tree or pole stands inside a house (trees keep their crowns clear too)", () => {
  expect(street.houses.length).toBeGreaterThan(10);
  for (const [x, z] of street.trees) for (const b of street.houses) expect(inBox(b, x, z, 2.9), `tree at ${x},${z}`).toBe(false);
  for (const [x, z] of street.poles) for (const b of street.houses) expect(inBox(b, x, z, 0.2), `pole at ${x},${z}`).toBe(false);
});

it("every house has a front door on its street face, at sidewalk height or above, with steps", () => {
  for (const b of street.houses) {
    const side = Math.sign(b.min.x + b.max.x), face = side * WALK;
    const door = street.doors.find(([x, z]) => Math.abs(x - face) < 0.3 && z > b.min.z && z < b.max.z);
    expect(door, `house at z ${b.min.z.toFixed(1)}..${b.max.z.toFixed(1)}`).toBeDefined();
    expect(door![2]).toBeGreaterThanOrEqual(0.16); // the threshold: on or above the sidewalk
  }
});

it("varied houses: several heights and both brick and painted fronts", () => {
  const heights = new Set(street.houses.map((b) => Math.round(b.max.y)));
  expect(heights.size).toBeGreaterThanOrEqual(3);
  expect(street.painted).toBeGreaterThan(0);
  expect(street.painted).toBeLessThan(street.houses.length);
});

it("still merged per material: a modest number of meshes", () => {
  for (const m of meshes) expect(m.geometry.getAttribute("position").count).toBeGreaterThan(0);
  expect(meshes.length).toBeLessThanOrEqual(62); // the house details add one vertex-coloured bucket
});
