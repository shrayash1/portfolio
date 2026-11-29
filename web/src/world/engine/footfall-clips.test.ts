// Footfall on the real Mesh2Motion walk and jog clips (public/journey/*.glb), posed by a real AnimationMixer.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { readFileSync } from "node:fs";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { Footfall } from "./footfall";

const dt = 1 / 60;
// the node:fs shim types only the utf8 form, hence the cast below
async function rig() {
  await MeshoptDecoder.ready;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const load = (name: string) => { const b = (readFileSync as unknown as (p: string) => Uint8Array)(`public/journey/${name}.glb`); return new Promise<GLTF>((res, rej) => loader.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, "", res, rej)); };
  const [walk, jog] = await Promise.all([load("walk"), load("jog")]);
  const scene: THREE.Object3D = walk.scene, mixer = new THREE.AnimationMixer(scene);
  const L = scene.getObjectByName("foot_l")!, R = scene.getObjectByName("foot_r")!, v = new THREE.Vector3();
  const feet = (): [number, number] => { L.updateWorldMatrix(true, false); R.updateWorldMatrix(true, false); return [v.setFromMatrixPosition(L.matrixWorld).y, v.setFromMatrixPosition(R.matrixWorld).y]; };
  return { mixer, feet, walk: mixer.clipAction(walk.animations[0]), jog: mixer.clipAction(jog.animations[0]) };
}
function record(r: Awaited<ReturnType<typeof rig>>, secs: number, at?: (t: number) => void) {
  const f = new Footfall(), plants: { t: number; foot: number }[] = [];
  for (let k = 0; k < secs / dt; k++) { at?.(k * dt); r.mixer.update(dt); for (const foot of f.update(r.feet(), dt)) plants.push({ t: k * dt, foot }); }
  return plants;
}

describe("footfall on the real clips", () => {
  for (const [clip, scale] of [["walk", 1], ["walk", 1.44], ["jog", 1], ["jog", 1.56]] as const) {
    it(`${clip} at ×${scale}: two alternating plants per cycle`, async () => {
      const r = await rig(), a = r[clip];
      a.timeScale = scale; a.play();
      const cycle = a.getClip().duration / scale, plants = record(r, cycle * 4);
      expect(plants.filter((p) => p.t >= cycle && p.t < 3 * cycle)).toHaveLength(4);
      for (let i = 1; i < plants.length; i++) expect(plants[i].foot).not.toBe(plants[i - 1].foot);
    });
  }

  it("through the game's walk-to-jog crossfade: no double steps", async () => {
    const r = await rig();
    r.walk.timeScale = 1.44; r.walk.play();
    const plants = record(r, 6, (t) => { if (Math.abs(t - 2.5) < dt / 2) { r.jog.reset().play(); r.jog.timeScale = 1.56; r.walk.crossFadeTo(r.jog, 0.25, false); } });
    for (const foot of [0, 1]) {
      const ts = plants.filter((p) => p.foot === foot).map((p) => p.t);
      for (let i = 1; i < ts.length; i++) expect(ts[i] - ts[i - 1]).toBeGreaterThan(0.5);
    }
    expect(plants.filter((p) => p.t > 3).length).toBeGreaterThanOrEqual(7); // the jog's pace: ~2.7 a second
  });
});
