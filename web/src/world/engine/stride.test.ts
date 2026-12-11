// The player's walk and run on a real avatar (public/journey/school.glb) with the real Mesh2Motion clips: the planted foot's
// speed against the ground speed the game moves at (feet that skate read as a funny run), and the run's lean and arm swing.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { readFileSync } from "node:fs";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { retarget, GAIN, LEAN_DEG } from "./retarget";
import { STRIDE, strideScale } from "./characters";
import { SPRINT_FOR } from "./stamina";

const WALK = 2.6, RUN = 2.6 * 2.7; // the game's walk speed and Shift-run speed (game.ts, stamina.ts)
const dt = 1 / 60;
/** The avatar's textures can't decode in node: drop them from the .glb's JSON chunk (the skeleton and mesh are what matter). */
function noTextures(buf: ArrayBuffer): ArrayBuffer {
  const dv = new DataView(buf), jsonLen = dv.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen)));
  delete json.images; delete json.textures; delete json.samplers;
  for (const m of json.materials ?? []) { const pbr = m.pbrMetallicRoughness; if (pbr) { delete pbr.baseColorTexture; delete pbr.metallicRoughnessTexture; } delete m.normalTexture; delete m.occlusionTexture; delete m.emissiveTexture; }
  let text = JSON.stringify(json); while (new TextEncoder().encode(text).length % 4) text += " ";
  const j = new TextEncoder().encode(text), rest = new Uint8Array(buf, 20 + jsonLen), out = new Uint8Array(20 + j.length + rest.length), od = new DataView(out.buffer);
  out.set(new Uint8Array(buf, 0, 20)); od.setUint32(8, out.length, true); od.setUint32(12, j.length, true); out.set(j, 20); out.set(rest, 20 + j.length);
  return out.buffer;
}
async function load() {
  await MeshoptDecoder.ready;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const read = (n: string) => { const b = (readFileSync as unknown as (p: string) => Uint8Array)(`public/journey/${n}.glb`); return new Promise<GLTF>((res, rej) => loader.parse(noTextures(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer), "", res, rej)); };
  const [walk, jog, idle, avatar] = await Promise.all(["walk", "jog", "idle", "school"].map(read));
  const clips = [walk, jog].map((g, i) => { const c = g.animations[0]; c.name = ["walk", "jog"][i]; return c; });
  const retargeted = retarget(avatar.scene, walk.scene, [...clips, idle.animations[0]]);
  return { model: avatar.scene, walk: retargeted[0], jog: retargeted[1], raw: clips };
}
/** Mean forward speed (m/s, negative = backwards) of the left foot relative to the hips over its fastest-backward 20 % of a cycle at timeScale 1,
 *  as a planted foot moves; the avatar faces +z here. Also the arm swing (range of the left upper arm's pitch) and mean torso lean. */
function gait(model: THREE.Object3D, clip: THREE.AnimationClip) {
  const foot = model.getObjectByName("LeftFoot")!, hips = model.getObjectByName("Hips")!, arm = model.getObjectByName("LeftArm")!, head = model.getObjectByName("Head")!, v = new THREE.Vector3(), h = new THREE.Vector3();
  const mixer = new THREE.AnimationMixer(model), act = mixer.clipAction(clip); act.play();
  const z: number[] = [], pitch: number[] = [], lean: number[] = [];
  for (let t = 0; t <= clip.duration; t += dt) {
    mixer.setTime(t); model.updateMatrixWorld(true);
    z.push(v.setFromMatrixPosition(foot.matrixWorld).z - h.setFromMatrixPosition(hips.matrixWorld).z);
    pitch.push(new THREE.Vector3(0, -1, 0).applyQuaternion(arm.getWorldQuaternion(new THREE.Quaternion())).z);
    lean.push(Math.atan2(v.setFromMatrixPosition(head.matrixWorld).z - h.z, v.y - h.y));
  }
  const vel = z.slice(1).map((p, i) => (p - z[i]) / dt).sort((a, b) => a - b), back = vel.slice(0, Math.floor(vel.length * 0.2));
  mixer.stopAllAction(); mixer.uncacheRoot(model);
  return { planted: -back.reduce((a, b) => a + b, 0) / back.length, armSwing: Math.max(...pitch) - Math.min(...pitch), lean: lean.reduce((a, b) => a + b, 0) / lean.length };
}

describe("walk and run on the avatar", () => {
  it("the stride table matches the retargeted clips (planted foot speed at timeScale 1)", async () => {
    const r = await load();
    for (const [m, clip] of [["walk", r.walk], ["jog", r.jog]] as const) {
      const g = gait(r.model, clip);
      console.log(m, "planted", g.planted.toFixed(2), "armSwing", g.armSwing.toFixed(2), "lean", (g.lean * 57.3).toFixed(1));
      expect(Math.abs(g.planted - STRIDE[m].nominal) / STRIDE[m].nominal).toBeLessThan(0.15);
    }
  });
  it("the clip speed puts the planted foot within 25 % of the ground speed (no skating) for the walk and the run", async () => {
    const r = await load();
    for (const [m, clip, speed] of [["walk", r.walk, WALK], ["jog", r.jog, RUN]] as const) {
      const planted = gait(r.model, clip).planted * strideScale(m, speed);
      expect(Math.abs(planted - speed) / speed).toBeLessThan(0.25);
    }
  });
  it("the run swings the arms wider than the authored clip and leans the body forward; the walk stays near upright", async () => {
    const r = await load();
    expect(GAIN.jog.upperarm_l).toBeGreaterThan(1);
    expect(LEAN_DEG.jog).toBeGreaterThanOrEqual(8);
    const run = gait(r.model, r.jog), walk = gait(r.model, r.walk);
    expect(run.lean).toBeGreaterThan(walk.lean + THREE.MathUtils.degToRad(6));
    expect(run.armSwing).toBeGreaterThan(walk.armSwing * 0.8);
  });
  it("walk/jog speeds never fall outside a believable cadence", () => {
    for (const m of ["walk", "jog", "tiredWalk"] as const) {
      expect(strideScale(m, 0.1)).toBeGreaterThanOrEqual(0.5);
      expect(strideScale(m, 99)).toBeLessThanOrEqual(2);
    }
    expect(SPRINT_FOR).toBeGreaterThan(0);
  });
});
