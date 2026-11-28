// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { buildBreak, land, TRAIL, BRIDGE, riverBed, CAMP, campY } from "./ch-break-scene";

// jsdom has no 2D canvas: a context whose every call is a no-op is enough to build the scene's geometry
const noop: unknown = new Proxy(() => noop, { get: (_t, k) => (k === "canvas" ? document.createElement("canvas") : noop), apply: () => noop });
vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => noop as CanvasRenderingContext2D);

const scene = new THREE.Scene(), world = buildBreak(scene), meshes: THREE.Mesh[] = [];
scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
const inst = meshes.filter((m) => (m as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh[];

it("the valley, the trail, the room: a few merged meshes and instanced forest and flags (draw-call budget)", () => {
  for (const m of meshes) expect(m.geometry?.getAttribute("position")?.count, "every bucket merged").toBeGreaterThan(0);
  expect(meshes.length).toBeLessThanOrEqual(22);
  expect(meshes.filter((m) => m.castShadow).length).toBeLessThanOrEqual(8);
  expect(() => world.update(2)).not.toThrow();
});

it("a dense rhododendron forest (instanced), red blossoms on it, and prayer flags", () => {
  const counts = inst.map((m) => m.count).sort((a, b) => b - a);
  expect(inst.length).toBe(4); // trunks, leaves, blossoms, flags
  expect(counts[0]).toBeGreaterThan(1500); // leaves: three crowns a tree, plus scree shrubs
  const reds = inst.find((m) => { const c = new THREE.Color(); m.getColorAt(0, c); return c.r > 0.4 && c.g < 0.15; });
  expect(reds, "red blossoms").toBeDefined();
});

it("the land: the trail climbs to a camp at ~45 m, the gorge drops under the bridge, and Api is a broad wall of snow far up the valley", () => {
  expect(campY).toBeGreaterThan(40);
  const mid = (BRIDGE.z0 + BRIDGE.z1) / 2;
  expect(land(0, mid) - riverBed(0)).toBeLessThan(2); // the gorge bottom, at the river
  // the massif: high across a wide front, not one peak
  const crest = [-300, -150, 0, 150, 300].map((x) => land(x, -760));
  expect(Math.min(...crest)).toBeGreaterThan(campY + 250);
  expect(Math.max(...crest) - Math.min(...crest)).toBeLessThan(250);
  expect(TRAIL[TRAIL.length - 1].z).toBeLessThan(CAMP.z + CAMP.r);
  // and it is snow there: the terrain's colours include near-white
  const ground = meshes.find((m) => m.geometry.getAttribute("position").count > 100000)!;
  const col = ground.geometry.getAttribute("color");
  let white = 0; for (let i = 0; i < col.count; i += 7) if (col.getX(i) > 0.75 && col.getY(i) > 0.75 && col.getZ(i) > 0.8) white++;
  expect(white).toBeGreaterThan(500);
});
