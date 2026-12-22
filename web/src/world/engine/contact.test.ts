import { expect, it } from "vitest";
import * as THREE from "three";
import { contactDiscs } from "./contact";

it("one disc per visible person, on the floor even in a jump, flat across a kerb and tilted on a slope", () => {
  const c = contactDiscs(4), man = (x: number, y: number, on = true) => { const o = new THREE.Object3D(); o.position.set(x, y, 0); o.visible = on; return o; };
  const at = (i: number) => { const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); c.mesh.getMatrixAt(i, m); m.decompose(p, q, s); return { y: p.y, s: s.x, up: new THREE.Vector3(0, 1, 0).applyQuaternion(q).y }; };
  c.set([man(0, 1), man(5, 0), man(9, 0, false)], () => 0);
  expect(c.mesh.count).toBe(2); expect(at(0).y).toBeCloseTo(0.012); expect(at(0).s).toBeLessThan(at(1).s);
  c.set([man(0.1, 0.16)], (x) => (x > 0 ? 0.16 : 0)); expect(at(0).up).toBeGreaterThan(0.8);
  c.set([man(0, 0)], (x) => x * 0.5); expect(at(0).up).toBeCloseTo(Math.cos(Math.atan(0.5)), 2);
});
