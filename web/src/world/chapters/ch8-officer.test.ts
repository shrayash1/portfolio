import { expect, it } from "vitest";
import * as THREE from "three";
import { dressOfficer, uniformPart, NAVY } from "./ch8-officer";
import type { Character } from "../engine/characters";

it("the uniform: head and hands keep their own look, the rest is navy, the feet black", () => {
  expect(uniformPart(0, 1.7, 0, 1.8, 0.8)).toBe("skin"); // head
  expect(uniformPart(0, 1.0, 0, 1.8, 0.8)).toBe("cloth"); // torso
  expect(uniformPart(0.75, 0.85, 0, 1.8, 0.8)).toBe("skin"); // a hand
  expect(uniformPart(0, 0.05, 0, 1.8, 0.8)).toBe("shoe");
});

it("dressing a figure: three material groups (its texture, navy, black), a cap on the head bone, a badge on the chest; its own geometry", () => {
  const root = new THREE.Group(), head = new THREE.Bone(), chest = new THREE.Bone(); head.name = "head"; chest.name = "spine_03";
  chest.position.y = 1.3; head.position.y = 0.35; chest.add(head);
  const geo = new THREE.BoxGeometry(0.6, 1.8, 0.3, 4, 12, 2).translate(0, 0.9, 0), n = geo.getAttribute("position").count;
  geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(new Array(n * 4).fill(0), 4)); geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(new Array(n).fill([1, 0, 0, 0]).flat(), 4));
  const mesh = new THREE.SkinnedMesh(geo, new THREE.MeshStandardMaterial()); mesh.add(chest); mesh.bind(new THREE.Skeleton([chest, head]));
  root.add(mesh);
  const c = { root, setMotion() {}, play() {}, update() {} } as unknown as Character;
  dressOfficer(c);
  expect(mesh.geometry).not.toBe(geo); // a copy: the shared model is left alone
  const mats = mesh.material as unknown as THREE.MeshStandardMaterial[];
  expect(mats).toHaveLength(3); expect(mats[1].color.getHex()).toBe(NAVY);
  expect(mesh.geometry.groups.map((g) => g.materialIndex)).toEqual([0, 1, 2]);
  expect(mesh.geometry.groups[1].count).toBeGreaterThan(mesh.geometry.groups[0].count); // mostly uniform
  expect(head.children.length).toBe(1); expect(chest.children.some((o) => (o as THREE.Mesh).isMesh)).toBe(true); // cap, badge
  const capY = new THREE.Vector3().setFromMatrixPosition(head.children[0].matrixWorld).y;
  expect(capY).toBeGreaterThan(1.6); expect(capY).toBeLessThan(1.85); // on top of the head
});
