// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { buildStudio, SAT0, SHAPES } from "./ch5-scene";

// jsdom has no 2D canvas: a context whose every call is a no-op is enough to build the scene's geometry
const noop: unknown = new Proxy(() => noop, { get: (_t, k) => (k === "canvas" ? document.createElement("canvas") : noop), apply: () => noop });
vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => noop as CanvasRenderingContext2D);

const build = () => {
  const scene = new THREE.Scene(), s = buildStudio(scene), meshes: THREE.Mesh[] = [];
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
  expect(new Set(patched.map((m) => (m.material as THREE.Material).customProgramCacheKey())).size).toBe(1);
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
