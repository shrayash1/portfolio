import { expect, it } from "vitest";
import * as THREE from "three";
import { forgetPeople, inSight, look, watchFor } from "./sight";

const at = (x: number, z: number) => { const root = new THREE.Group(), model = new THREE.Group(); root.add(model); root.position.set(x, 0, z); root.updateMatrixWorld(true); return watchFor(root, model); };

it("people in the picture move, far ones in fewer steps; those behind the camera rest and aren't drawn; in a film whoever is about keeps moving", () => {
  forgetPeople();
  const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 500); cam.position.set(0, 1.6, 0); // facing -z
  const near = at(0, -8), mid = at(3, -35), far = at(0, -80), behind = at(0, 30), hidden = at(0, -10); hidden.root.visible = false;
  look(cam, false);
  expect([near, mid, far, behind].map((p) => p.every)).toEqual([1, 2, 3, 0]);
  expect(near.model.visible).toBe(true); expect(behind.model.visible).toBe(false); behind.root.position.y = 5; behind.root.updateMatrixWorld(); expect(behind.model.matrixWorld.elements[13]).toBe(0); near.root.position.y = 5; near.root.updateMatrixWorld(); expect(near.model.matrixWorld.elements[13]).toBe(5);
  expect(hidden.every).toBe(1); // ready the moment its chapter shows it
  expect(inSight(0, 1, -20, 3)).toBe(true); expect(inSight(0, 1, 20, 3)).toBe(false);
  look(cam, true); expect(inSight(0, 1, 20, 3)).toBe(true); const close = at(0, 12); look(cam, true); expect([near, mid, far, close, behind].map((p) => p.every)).toEqual([1, 1, 1, 3, 0]); expect(far.model.visible).toBe(true); expect(close.model.visible).toBe(false); // (12 m behind the camera: ready for the next cut)
  forgetPeople();
});
