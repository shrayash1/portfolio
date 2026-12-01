import { expect, it } from "vitest";
import * as THREE from "three";
import { tiredClips } from "./tired";

it("the tired clips: a looping stance bent forward at the spine (a turn about +x for a rig facing +z), and the walk slumped", () => {
  const bone = (n: string, y: number) => { const b = new THREE.Bone(); b.name = n; b.position.y = y; return b; };
  const pelvis = bone("pelvis", 1), s1 = bone("spine_01", 0.1), s2 = bone("spine_02", 0.1), s3 = bone("spine_03", 0.1), head = bone("head", 0.2);
  pelvis.add(s1); s1.add(s2); s2.add(s3); s3.add(head); const rig = new THREE.Group(); rig.add(pelvis);
  const idle = new THREE.AnimationClip("idle", 2, [new THREE.QuaternionKeyframeTrack("spine_02.quaternion", [0, 2], [0, 0, 0, 1, 0, 0, 0, 1])]);
  const walk = new THREE.AnimationClip("walk", 1, [new THREE.QuaternionKeyframeTrack("spine_01.quaternion", [0, 1], [0, 0, 0, 1, 0, 0, 0, 1])]);
  const [tired, slumped] = tiredClips(rig, idle, walk);
  expect(tired.duration).toBeCloseTo(1.2);
  const mixer = new THREE.AnimationMixer(rig); mixer.clipAction(tired).play(); mixer.update(0.01); rig.updateMatrixWorld(true);
  const top = head.getWorldPosition(new THREE.Vector3());
  expect(top.z).toBeGreaterThan(0.1); // the head forward (+z): bent over
  const m2 = new THREE.AnimationMixer(rig); mixer.stopAllAction(); m2.clipAction(slumped).play(); m2.update(0.01); rig.updateMatrixWorld(true);
  const z2 = head.getWorldPosition(new THREE.Vector3()).z; expect(z2).toBeGreaterThan(0.01); expect(z2).toBeLessThan(top.z); // slumped, less than the stance
  expect(slumped.duration).toBe(1);
});
