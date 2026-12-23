// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { buildStudio, SAT0, SHAPES, SCREEN, BENCH_BOX, OFFICE_FURNITURE, YETI_START, YETI_END } from "./ch6-scene";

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
  const { scene, meshes, s } = build(), lamps: THREE.PointLight[] = [];
  scene.traverse((o) => { if ((o as THREE.PointLight).isPointLight) lamps.push(o as THREE.PointLight); });
  s.setSaturation(SAT0); const cold = lamps.map((l) => l.color.getHex());
  const patched = meshes.filter((m) => !(m.material as THREE.Material).userData.keepColour);
  expect(patched.length).toBeGreaterThan(5);
  const shaders = patched.map((m) => compile(m.material as THREE.Material));
  for (const sh of shaders) {
    expect(sh.fragmentShader).toContain("uSat");
    expect(sh.uniforms.uSat.value).toBe(SAT0);
  }
  s.setSaturation(1);
  expect(lamps.filter((l, i) => l.color.getHex() !== cold[i]).length).toBeGreaterThanOrEqual(2); // the room's own light changes too, not just the screen
  expect(shaders.every((sh) => sh.uniforms.uSat.value === 1)).toBe(true); // shared: one write recolours everything
  const keys = new Set(patched.map((m) => (m.material as THREE.Material).customProgramCacheKey()));
  expect([...keys].every((k) => k.startsWith("desat-"))).toBe(true);
  expect(keys.size).toBeLessThanOrEqual(5); // the screen, plain, the walls, the floor, the furniture's wood grain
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

it("the launch's colour comes as a wave from a point, reaching the lamps as it passes; a full saturation clears it", () => {
  const { meshes, s, scene } = build(), m = meshes.find((x) => !(x.material as THREE.Material).userData.keepColour)!, u = compile(m.material as THREE.Material).uniforms as unknown as { uWave: { value: THREE.Vector3 } }, lamps: THREE.PointLight[] = [];
  scene.traverse((o) => { if ((o as THREE.PointLight).isPointLight) lamps.push(o as THREE.PointLight); });
  s.setSaturation(SAT0); const cold = lamps.map((l) => l.color.getHex()), changed = () => lamps.filter((l, i) => l.color.getHex() !== cold[i]).length;
  s.wave(0, -3, 1); expect(u.uWave.value.toArray()).toEqual([0, -3, 1]); expect(changed()).toBe(0); // not there yet
  s.wave(0, -3, 15); expect(changed()).toBeGreaterThanOrEqual(2);
  s.setSaturation(1); expect(u.uWave.value.z).toBe(0);
});

it("the launch can hang a found shape in the air and take it away again; the air is clear unless a scene fills it", () => {
  const { scene, s } = build(), circle = scene.getObjectByName("shape-circle")!, air = scene.getObjectByName("air")!;
  s.collect(0); expect(circle.visible).toBe(false); expect(air.visible).toBe(false);
  s.shape(0, [0, 1.5, -3], 0.5); s.update(3); expect(circle.visible).toBe(true); expect(circle.position.toArray()).toEqual([0, 1.5, -3]); // (its own bobbing lets go of it)
  s.shape(0, null); expect(circle.visible).toBe(false);
  for (const kind of ["snow", "paint"] as const) for (const t of [0, 1, 4]) { s.flakes(kind, [2, 0, -5], t); const p = (air as THREE.Points).geometry.getAttribute("position"); for (let i = 0; i < p.count; i++) expect(p.getY(i)).toBeGreaterThan(0); }
  s.flakes("snow", [0, 0, 0], -1); expect(air.visible).toBe(false);
});

it("each shape has sparks in its own colour rising above the desks; they go with it", () => {
  const { scene, s } = build(), sparks = SHAPES.map((x) => scene.getObjectByName(`sparks-${x.kind}`) as THREE.Points);
  sparks.forEach((p, k) => {
    expect(p?.visible).toBe(true);
    const c = new THREE.Color(SHAPES[k].color), u = (p.material as THREE.ShaderMaterial).uniforms;
    expect(u.uC.value.r / u.uC.value.b).toBeCloseTo(c.r / c.b);
  });
  s.update(1, new THREE.Vector3(0, 0, 4)); const far = sparks[1].scale.x;
  s.update(1, new THREE.Vector3(SHAPES[1].pos[0] + 1, 0, SHAPES[1].pos[2])); expect(sparks[1].scale.x).toBeGreaterThan(far); // busier when you're close
  s.collect(1);
  expect(sparks[1].visible).toBe(false);
});
