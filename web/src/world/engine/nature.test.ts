import { expect, it } from "vitest";
import * as THREE from "three";
import { forest, roadCut } from "./nature";

it("terrain is cut flat along a road and rises into hills away from it", () => {
  const road = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 50), new THREE.Vector3(0, 0, -50)]);
  const h = roadCut(road, { flat: 4.5, rise: 16, height: 20, seed: 1 });
  expect(h(0, 0)).toBeLessThanOrEqual(0);
  expect(h(4, 10)).toBeLessThanOrEqual(0);
  expect(h(30, 0)).toBeGreaterThan(8);
  expect(h(-30, 0)).toBeGreaterThan(8);
  expect(h(30, 0)).toBe(h(30, 0)); // deterministic
});

it("a forest is one draw: small spots are bushes, the rest trees, conifers only where asked", () => {
  const spots = Array.from({ length: 200 }, (_, i) => [i, 10, 0, i % 4 ? 3 : 0.7] as [number, number, number, number]), root = new THREE.Group();
  const m = forest(root, spots, [0x3f6a2c, 0x4d7a31], 50), none = forest(new THREE.Group(), spots, [0x3f6a2c]);
  const cells = (f: THREE.InstancedMesh) => Array.from(f.geometry.getAttribute("cell").array);
  expect(root.children).toEqual([m]); expect(m.count).toBe(200);
  spots.forEach(([, , , r], i) => expect(cells(m)[i] === 7).toBe(r < 1.3));
  const pines = cells(m).filter((c) => c === 5 || c === 6).length; expect(pines).toBeGreaterThan(50); expect(pines).toBeLessThan(100);
  expect(cells(none).some((c) => c === 5 || c === 6)).toBe(false);
  const at = new THREE.Matrix4(), v = new THREE.Vector3(); m.getMatrixAt(1, at); v.setFromMatrixPosition(at); expect(v.y).toBeLessThan(10); // rooted in the ground, not on it
});
