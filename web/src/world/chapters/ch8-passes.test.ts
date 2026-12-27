// @vitest-environment jsdom
// The draw calls of one rendered frame of Ch.8 on the main street after the intro, counted the way the browser draws it:
// the main pass (meshes in the camera's view), the shadow pass (shadow casters in the sun's shadow box), the AO pass
// (Ch.8 turns it off), the sky, the characters and the full-screen post passes.
import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { readFileSync } from "node:fs";

vi.spyOn(console, "warn").mockImplementation(() => {});
const noop: unknown = new Proxy(() => noop, { get: (_t, k) => (k === "canvas" ? document.createElement("canvas") : noop), apply: () => noop });
vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => noop as CanvasRenderingContext2D);
vi.mock("../engine/characters", () => ({ loadNpc: vi.fn(async () => { throw new Error("no models in tests"); }), loadAvatarActor: vi.fn(async () => { throw new Error("no"); }) }));
// the CC0 kits and cars as the browser gets them (read from public/): the frame is counted with the real town
const HERE = import.meta.url; // (not written into new URL() directly: vite rewrites that pattern)
const readPublic = async (u: string) => { const b = readFileSync(new URL("../../../public/" + u, HERE)), ab = new ArrayBuffer(b.length); new Uint8Array(ab).set(b); return ab; }; // (called only once the test runs; a copy in this realm: the loader checks instanceof ArrayBuffer)
vi.mock("./ch8-kits", async (orig) => { const m = await orig<typeof import("./ch8-kits")>(); return { ...m, loadKits: () => m.loadKits(readPublic) }; });
vi.mock("./ch8-cars", async (orig) => { const m = await orig<typeof import("./ch8-cars")>(); return { ...m, loadCarModels: () => m.loadCarModels(readPublic) }; });

import { chapter8, PED_PATHS } from "./ch8";
import { SPAWN, SLAB } from "./ch8-scene";
import { TIMES } from "../engine/sky";
import type { ChapterApi } from "./types";

const visible = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false; return true; };
function inView(m: THREE.Mesh, f: THREE.Frustum) {
  if (!m.frustumCulled) return true;
  const g = m.geometry, im = m as THREE.InstancedMesh;
  if (im.isInstancedMesh) { if (!im.boundingSphere) im.computeBoundingSphere(); return f.intersectsSphere(im.boundingSphere!.clone().applyMatrix4(m.matrixWorld)); }
  if (!g.boundingSphere) g.computeBoundingSphere();
  return f.intersectsSphere(g.boundingSphere!.clone().applyMatrix4(m.matrixWorld));
}
const frustumOf = (cam: THREE.Camera) => { cam.updateMatrixWorld(); (cam as THREE.PerspectiveCamera).updateProjectionMatrix?.(); return new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); };

it("one frame on the main street after the intro stays under ~140 draw calls, all passes counted", async () => {
  const scene = new THREE.Scene();
  await chapter8.build(scene);
  const api = new Proxy({}, { get: () => () => Promise.resolve() }) as unknown as ChapterApi;
  const p = new THREE.Vector3(SPAWN[0], SLAB, SPAWN[1]);
  for (let k = 0; k < 10; k++) { chapter8.drive?.(1 / 60, { throttle: 0, steer: 0, brake: false, horn: false }, api); chapter8.update?.(k / 60, 1 / 60, p); }
  scene.updateMatrixWorld(true);
  // the follow camera behind you, facing down the street (+x), as the intro leaves you
  const cam = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 1200); cam.position.set(p.x - 4.4, p.y + 2.4, p.z + 0.45); cam.lookAt(p.x + 10, p.y + 1.6, p.z);
  // the sun's shadow box: 80 × 80 m round you, 320 m deep, from the golden-hour sun
  const t = TIMES[chapter8.time], sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - t.elev), THREE.MathUtils.degToRad(t.az));
  const sc = new THREE.OrthographicCamera(-40, 40, 40, -40, 1, 320); sc.position.copy(p).addScaledVector(sunDir, 120); sc.lookAt(p);
  const fMain = frustumOf(cam), fShadow = frustumOf(sc);
  let main = 0, shadow = 0;
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !visible(m)) return;
    if (inView(m, fMain)) main++;
    if (m.castShadow && inView(m, fShadow)) shadow++;
  });
  const ao = chapter8.ao === false ? 0 : main; // GTAO draws the scene again
  const sky = 1, people = ((chapter8.npcs.length + PED_PATHS.length + 2) * 2 + 5) * 2; // NPCs, the pedestrians, the two at the station // ~2 meshes per NPC model, ~5 for your avatar; main + shadow
  const post = 14; // bloom (~12 full-screen draws) and the output pass
  const total = main + shadow + ao + sky + people + post;
  console.info("ch8 frame draw calls", { main, shadow, ao, sky, people, post, total });
  expect(chapter8.ao).toBe(false);
  const names = new Set<string>(); scene.traverse((o) => names.add(o.name)); expect(names.has("strip-brick") && names.has("nature-tree-leaves")).toBe(true); // (the kits did load)
  expect(total).toBeLessThanOrEqual(142); // (the bay is one more)
});
