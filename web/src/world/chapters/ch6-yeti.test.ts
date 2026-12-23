import { expect, it } from "vitest";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { faceGeometry, growYeti, makeYeti } from "./ch6-yeti";
import type { Character } from "../engine/characters";

// a small stand-in for the Mesh2Motion body: a tube round each bone, facing +z, arms out to the sides
const rig = () => {
  const bones: THREE.Bone[] = [], mk = (name: string, parent: THREE.Bone | null, x: number, y: number, z = 0) => { const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); parent?.add(b); bones.push(b); return b; };
  const pelvis = mk("pelvis", null, 0, 1), s1 = mk("spine_01", pelvis, 0, 0.12), s2 = mk("spine_02", s1, 0, 0.14), s3 = mk("spine_03", s2, 0, 0.14), neck = mk("neck_01", s3, 0, 0.22), head = mk("head", neck, 0, 0.13);
  for (const [s, k] of [["l", 1], ["r", -1]] as const) {
    const c = mk("clavicle_" + s, s3, k * 0.05, 0.12), u = mk("upperarm_" + s, c, k * 0.13, 0), l = mk("lowerarm_" + s, u, k * 0.27, 0), h = mk("hand_" + s, l, k * 0.25, 0); mk("middle_01_" + s, h, k * 0.1, 0);
    const t = mk("thigh_" + s, pelvis, k * 0.1, -0.05), f = mk("calf_" + s, t, 0, -0.42), o = mk("foot_" + s, f, 0, -0.44); mk("ball_" + s, o, 0, -0.06, 0.13);
  }
  const model = new THREE.Group(); model.add(pelvis); model.updateMatrixWorld(true);
  const parts = bones.map((b, i) => { const p = b.getWorldPosition(new THREE.Vector3()), g = new THREE.SphereGeometry(b.name === "head" ? 0.12 : 0.09, 14, 10).translate(p.x, p.y + (b.name === "head" ? 0.1 : 0), p.z), n = g.getAttribute("position").count; g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(Array.from({ length: n * 4 }, (_, k) => (k % 4 ? 0 : i)), 4)); g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(Array.from({ length: n * 4 }, (_, k) => (k % 4 ? 0 : 1)), 4)); return g; });
  const body = new THREE.SkinnedMesh(mergeGeometries(parts)!, new THREE.MeshStandardMaterial()); model.add(body); body.bind(new THREE.Skeleton(bones)); model.updateMatrixWorld(true);
  return { model, body, bones, head };
};
const at = (b: THREE.Object3D) => b.getWorldPosition(new THREE.Vector3());

it("his hair is one mesh on the body's own skeleton, thousands of locks, none of them over his face; phones get fewer", () => {
  const { model, body, bones, head } = rig(), y = makeYeti(model)!, g = y.coat.geometry, p = g.getAttribute("position"), si = g.getAttribute("skinIndex"), hi = bones.indexOf(head as THREE.Bone);
  expect(y.coat.skeleton).toBe(body.skeleton); expect(y.coat.name).toBe("yeti-coat"); expect(p.count).toBeGreaterThan(30000); expect(Array.from(p.array).every(Number.isFinite)).toBe(true);
  const front = at(head).add(new THREE.Vector3(0, 0.1, 0)), bald = new THREE.Vector3(); let over = 0, onHead = 0;
  for (let i = 0; i < p.count; i += 8) { if (si.getX(i) !== hi) continue; onHead++; bald.fromBufferAttribute(p, i).sub(front); if (bald.z > 0.12 && Math.hypot(bald.x, bald.y) < 0.03) over++; }
  expect(onHead).toBeGreaterThan(150); expect(over).toBe(0);
  let meshes = 0; model.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes++; }); expect(meshes).toBe(3); // the body, the hair, the face
  expect(makeYeti(rig().model, true)!.coat.geometry.index!.count).toBeLessThan(g.index!.count / 3);
  expect(makeYeti(new THREE.Group())).toBeNull(); // nothing to build on
});

it("the face: blink, open mouth, smile and brows all move it, and it faces the way he does", () => {
  const g = faceGeometry(0.14, 0.15, 0.13); expect(g.morphAttributes.position).toHaveLength(4);
  for (const m of g.morphAttributes.position) { const far = Math.max(...Array.from(m.array).map(Math.abs)); expect(far).toBeGreaterThan(0.004); expect(far).toBeLessThan(0.09); }
  const { model } = rig(), y = makeYeti(model)!; y.update(0, 0.016); const n = new THREE.Vector3(0, 0, 1).transformDirection(y.face.matrixWorld); expect(n.z).toBeGreaterThan(0.99);
});

it("he looks at you as far as a neck goes, blinks, talks, and his hand goes where it is sent with the elbow bent", () => {
  const { model, bones } = rig(), y = makeYeti(model)!, hand = bones.find((b) => b.name === "hand_r")!, rest = bones.map((b) => b.quaternion.clone());
  const frame = (t: number) => { bones.forEach((b, i) => b.quaternion.copy(rest[i])); y.update(t, 1 / 30); }; // (the clip poses the bones afresh each frame)
  const look = () => new THREE.Vector3(0, 0, 1).transformDirection(y.face.matrixWorld); let blinks = 0, open = 0;
  y.look = new THREE.Vector3(3, 1.6, 3); y.talking = true; for (let k = 0; k < 240; k++) { frame(k / 30); blinks = Math.max(blinks, y.face.morphTargetInfluences![0]); open = Math.max(open, y.face.morphTargetInfluences![1]); }
  expect(look().x).toBeGreaterThan(0.6); expect(blinks).toBeGreaterThan(0.7); expect(open).toBeGreaterThan(0.4);
  y.look = new THREE.Vector3(0, 1.6, -5); for (let k = 0; k < 120; k++) frame(k / 30); expect(look().z).toBeGreaterThan(0.4); // not right round
  y.talking = false; y.reach = new THREE.Vector3(-0.35, 1.3, 0.3); y.reachK = 1; frame(9); expect(at(hand).distanceTo(y.reach)).toBeLessThan(0.02);
  y.reach = new THREE.Vector3(-0.3, 1.4, 5); frame(9); expect(at(hand).z).toBeGreaterThan(0.4); // too far: he stretches toward it
  y.reachK = 0; frame(9); expect(at(hand).z).toBeCloseTo(0, 1);
});

it("grown on a character, he follows its every update, and is still while he is hidden", () => {
  const { model } = rig(); let n = 0; const c = { root: model, update: () => { n++; }, play() {}, setMotion() {} } as unknown as Character, y = growYeti(c)!; y.smile = 1;
  c.update(0.1); expect(n).toBe(1); expect(y.face.morphTargetInfluences![2]).toBe(1); model.visible = false; y.smile = 0; c.update(0.1); expect(n).toBe(2); expect(y.face.morphTargetInfluences![2]).toBe(1);
});
