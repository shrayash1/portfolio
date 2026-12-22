// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { buildStudio, yetiCoat, SAT0, SHAPES, SCREEN, BENCH_BOX, OFFICE_FURNITURE, YETI_START, YETI_END } from "./ch6-scene";

// jsdom has no 2D canvas: a context whose every call is a no-op is enough to build the scene's geometry
const noop: unknown = new Proxy(() => noop, { get: (_t, k) => (k === "canvas" ? document.createElement("canvas") : noop), apply: () => noop });
vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => noop as CanvasRenderingContext2D);

const build = () => {
  const scene = new THREE.Scene(), s = buildStudio(scene), meshes: THREE.Mesh[] = [];
  scene.updateMatrixWorld(true);
  scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  return { scene, s, meshes };
};
// what three does when it compiles a patched material: hand onBeforeCompile a shader and read back the uniform
const compile = (m: THREE.Material) => {
  const sh = { uniforms: {} as Record<string, { value: number }>, fragmentShader: "void main() {\n#include <opaque_fragment>\n}", vertexShader: "" };
  m.onBeforeCompile(sh as unknown as THREE.WebGLProgramParametersWithUniforms, {} as THREE.WebGLRenderer);
  return sh;
};

it("the studio builds into a few merged meshes (draw-call budget)", () => {
  const { meshes, s } = build();
  for (const m of meshes) expect(m.geometry?.getAttribute("position")?.count, "every bucket merged").toBeGreaterThan(0);
  expect(meshes.length).toBeLessThanOrEqual(18);
  expect(meshes.filter((m) => m.castShadow).length).toBeLessThanOrEqual(6);
  expect(() => s.update(1)).not.toThrow();
});

it("the office starts grey: one shared saturation uniform on every material, which the launch turns up to full colour", () => {
  const { meshes, s } = build();
  const patched = meshes.filter((m) => !(m.material as THREE.Material).userData.keepColour);
  expect(patched.length).toBeGreaterThan(5);
  const shaders = patched.map((m) => compile(m.material as THREE.Material));
  for (const sh of shaders) {
    expect(sh.fragmentShader).toContain("uSat");
    expect(sh.uniforms.uSat.value).toBe(SAT0);
  }
  s.setSaturation(1);
  expect(shaders.every((sh) => sh.uniforms.uSat.value === 1)).toBe(true); // shared: one write recolours everything
  const keys = new Set(patched.map((m) => (m.material as THREE.Material).customProgramCacheKey()));
  expect([...keys].every((k) => k.startsWith("desat-"))).toBe(true);
  expect(keys.size).toBeLessThanOrEqual(4); // plain, the walls, the floor, the furniture's wood grain
  // a new visit starts grey again
  const again = build().meshes.find((m) => !(m.material as THREE.Material).userData.keepColour)!;
  expect(compile(again.material as THREE.Material).uniforms.uSat.value).toBe(SAT0);
});

it("the shapes keep their colours, glow, and disappear when collected", () => {
  const { meshes, s } = build();
  const shapes = meshes.filter((m) => m.name.startsWith("shape-"));
  expect(shapes.map((m) => m.name)).toEqual(SHAPES.map((x) => `shape-${x.kind}`));
  for (const m of shapes) {
    const mat = m.material as THREE.MeshStandardMaterial;
    expect(mat.userData.keepColour).toBe(true);
    expect(mat.emissiveIntensity).toBeGreaterThan(0.5);
  }
  s.collect(1);
  expect(shapes.map((m) => m.visible)).toEqual([true, false, true]);
});

it("Y2: nothing sits in front of the LED wall's face (the moiré was the screen z-fighting with its bezel's face)", () => {
  const { meshes } = build(), rc = new THREE.Raycaster();
  for (const [x, y] of [[0, SCREEN.y], [-2, 2.4], [2.2, 0.9]]) {
    rc.set(new THREE.Vector3(x, y, SCREEN.z + 3), new THREE.Vector3(0, 0, -1));
    const hits = rc.intersectObjects(meshes, false);
    expect(hits[0]?.object.name, `at ${x},${y}`).toBe("led-wall");
    const behind = hits.find((h) => h.object !== hits[0].object)!;
    expect(behind.distance - hits[0].distance, "clear of the bezel: no z-fighting").toBeGreaterThan(0.01);
  }
});

it("the media bench is solid and the yeti steps out beside it; a trimmed set of lights", () => {
  expect(OFFICE_FURNITURE).toContain(BENCH_BOX);
  for (const p of [YETI_START, YETI_END]) expect(p[0] < BENCH_BOX.min.x - 0.4 || p[0] > BENCH_BOX.max.x + 0.4).toBe(true);
  expect(Math.abs(YETI_END[0])).toBeLessThan(SCREEN.w / 2); // still out of the screen
  const { scene } = build();
  let lights = 0; scene.traverse((o) => { if ((o as THREE.PointLight).isPointLight) lights++; });
  expect(lights).toBeLessThanOrEqual(5);
});

it("Y1: the yeti's coat is one skinned mesh on the body's own skeleton: tufts follow their bones, a big furry head, a blue face", () => {
  // a small stand-in rig: pelvis -> spine_01 -> neck_01 -> head -> head_leaf, and a leg with a foot pointing +z
  const mk = (name: string, y: number, z = 0) => { const b = new THREE.Bone(); b.name = name; b.position.set(0, y, z); return b; };
  const pelvis = mk("pelvis", 1), spine = mk("spine_01", 0.3), neck = mk("neck_01", 0.35), head = mk("head", 0.12), leaf = mk("head_leaf", 0.2);
  const thigh = mk("thigh_l", -0.05), calf = mk("calf_l", -0.45), foot = mk("foot_l", -0.45), ball = mk("ball_l", -0.05, 0.12);
  pelvis.add(spine, thigh); spine.add(neck); neck.add(head); head.add(leaf); thigh.add(calf); calf.add(foot); foot.add(ball);
  const bones = [pelvis, spine, neck, head, leaf, thigh, calf, foot, ball];
  const g = new THREE.BoxGeometry(0.3, 1.8, 0.2);
  const n = g.getAttribute("position").count;
  g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(new Array(n * 4).fill(0), 4));
  g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
  const body = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial());
  const model = new THREE.Group(); model.add(body, pelvis); model.updateMatrixWorld(true);
  body.bind(new THREE.Skeleton(bones));
  const coat = yetiCoat(model)!;
  expect(coat).toBeTruthy();
  expect((coat as THREE.SkinnedMesh).isSkinnedMesh).toBe(true);
  expect(coat.skeleton).toBe(body.skeleton);
  expect(coat.parent).toBe(model);
  let meshes = 0; model.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes++; });
  expect(meshes).toBe(2); // the body and one coat: one extra draw call
  const pos = coat.geometry.getAttribute("position"), idx = coat.geometry.getAttribute("skinIndex"), col = coat.geometry.getAttribute("color");
  const headI = bones.indexOf(head), headW = head.getWorldPosition(new THREE.Vector3());
  let onHead = 0, blue = 0, far = 0;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    if (idx.getX(i) !== headI) continue;
    onHead++;
    v.fromBufferAttribute(pos, i);
    if (v.distanceTo(headW) > 0.6) far++;
    if (col.getZ(i) > col.getX(i) + 0.15) blue++;
  }
  expect(onHead).toBeGreaterThan(200); // a big furry head
  expect(far).toBe(0);
  expect(blue).toBeGreaterThan(0); // the light-blue face
  // the coat follows the bones: turn the head and its tufts move with it
  const i0 = Array.from({ length: pos.count }, (_, i) => i).find((i) => idx.getX(i) === headI)!;
  const rest = coat.applyBoneTransform(i0, new THREE.Vector3().fromBufferAttribute(pos, i0));
  head.rotation.y = 1.2; head.position.x += 0.3; model.updateMatrixWorld(true); coat.skeleton.update();
  const moved = coat.applyBoneTransform(i0, new THREE.Vector3().fromBufferAttribute(pos, i0));
  expect(moved.distanceTo(rest)).toBeGreaterThan(0.2);
});

it("each shape has a light column and sparkles you can see across the room; they go with it", () => {
  const { scene, s } = build();
  const cols = SHAPES.map((x) => scene.getObjectByName(`beam-${x.kind}`) as THREE.Mesh);
  const sparks = SHAPES.map((x) => scene.getObjectByName(`sparks-${x.kind}`) as THREE.Points);
  for (const c of cols) { expect(c).toBeDefined(); expect((c.material as THREE.Material).blending).toBe(THREE.AdditiveBlending); expect(c.castShadow).toBe(false); }
  for (const p of sparks) expect(p).toBeDefined();
  const height = new THREE.Box3().setFromObject(cols[0]).getSize(new THREE.Vector3()).y;
  expect(height).toBeGreaterThan(2); // tall: it rises above the desks
  const far = new THREE.Vector3(0, 0, 4), near = new THREE.Vector3(SHAPES[1].pos[0] + 1, 0, SHAPES[1].pos[2]);
  s.update(1, far); const o1 = (cols[1].material as THREE.MeshBasicMaterial).opacity;
  s.update(1, near); const o2 = (cols[1].material as THREE.MeshBasicMaterial).opacity;
  expect(o2).toBeGreaterThan(o1); // a pulse when you're close
  s.collect(1);
  expect(cols[1].visible || sparks[1].visible).toBe(false);
});
