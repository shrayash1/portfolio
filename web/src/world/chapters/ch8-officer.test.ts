import { expect, it } from "vitest";
import * as THREE from "three";
import { dressOfficer } from "./ch8-officer";
import type { Character } from "../engine/characters";

it("dressing a figure: a cap on the head bone just above the eyes, a badge on the chest", () => {
  const root = new THREE.Group(), head = new THREE.Bone(), chest = new THREE.Bone(), eye = new THREE.Bone(); head.name = "head"; chest.name = "spine_03"; eye.name = "LeftEye";
  chest.position.y = 1.3; head.position.y = 0.3; eye.position.set(0.03, 0.1, -0.08); chest.add(head); head.add(eye); root.add(chest);
  dressOfficer({ root, setMotion() {}, play() {}, update() {} } as unknown as Character);
  const cap = head.children.find((o) => o !== eye)!; expect(cap).toBeTruthy(); expect(chest.children.some((o) => (o as THREE.Mesh).isMesh)).toBe(true); // cap, badge
  const y = new THREE.Vector3().setFromMatrixPosition(cap.matrixWorld).y; expect(y).toBeGreaterThan(1.74); expect(y).toBeLessThan(1.82);
});
