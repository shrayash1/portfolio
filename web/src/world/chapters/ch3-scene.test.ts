// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { buildStudio, BILLBOARD } from "./ch3-scene";

// jsdom has no 2D canvas: a context whose every call is a no-op is enough to build the scene's geometry
const noop: unknown = new Proxy(() => noop, { get: (_t, k) => (k === "canvas" ? document.createElement("canvas") : noop), apply: () => noop });
vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => noop as CanvasRenderingContext2D);

it("the studio and the street build into a few merged meshes (draw-call budget)", () => {
  const scene = new THREE.Scene();
  const s = buildStudio(scene);
  const drawn: THREE.Mesh[] = [];
  scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) drawn.push(o as THREE.Mesh); });
  for (const m of drawn) expect(m.geometry?.getAttribute("position")?.count, "every bucket merged").toBeGreaterThan(0);
  expect(drawn.length).toBeLessThanOrEqual(24); // ~16 merged buckets + a handful of boards and the LEDs
  const casters = drawn.filter((m) => m.castShadow).length;
  expect(casters).toBeLessThanOrEqual(6); // drawn again in the shadow pass
  // the billboard board is there, and it brightens at dusk
  const board = drawn.find((m) => Math.abs(m.position.x - (BILLBOARD.x - 0.02)) < 1e-6 && m.position.y === BILLBOARD.y)!;
  const mat = board.material as THREE.MeshStandardMaterial;
  s.setLamps(0); const day = mat.emissiveIntensity;
  s.setLamps(1); expect(mat.emissiveIntensity).toBeGreaterThan(day * 3);
  expect(() => s.update(1.5)).not.toThrow();
});
