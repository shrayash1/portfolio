// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { buildBreak, land, TRAIL, BRIDGE, riverBed, riverZ, RIVER_Z, CAMP, campY } from "./ch-break-scene";

// jsdom has no 2D canvas: a context whose every call is a no-op is enough to build the scene's geometry
const noop: unknown = new Proxy(() => noop, { get: (_t, k) => (k === "canvas" ? document.createElement("canvas") : noop), apply: () => noop });
vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => noop as CanvasRenderingContext2D);

const scene = new THREE.Scene(), world = buildBreak(scene), meshes: THREE.Mesh[] = [];
scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
const inst = meshes.filter((m) => (m as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh[];

it("the valley, the trail, the room: a few merged meshes and instanced forest and flags (draw-call budget)", () => {
  for (const m of meshes) expect(m.geometry?.getAttribute("position")?.count, "every bucket merged").toBeGreaterThan(0);
  expect(meshes.length).toBeLessThanOrEqual(30); // with the room's door, its knob and the morning behind it (drawn only in the opening); incl. the study's props (in the room: frustum-culled on the trail)
  expect(meshes.filter((m) => m.castShadow).length).toBeLessThanOrEqual(9); // (the bridge's timber casts too)
  expect(() => world.update(2)).not.toThrow();
});

it("a dense rhododendron forest (instanced), red blossoms on it, and prayer flags", () => {
  expect(inst.length).toBe(5); // trunks, near crowns, far crowns, blossoms, flags
  const crowns = inst.filter((m) => m.geometry.getAttribute("position").count >= 60 && m.geometry.getAttribute("position").count <= 240).reduce((a, m) => a + m.count, 0);
  expect(crowns).toBeGreaterThan(900); // three crowns a tree, plus shrubs
  const reds = inst.find((m) => { const c = new THREE.Color(); m.getColorAt(0, c); return c.r > 0.4 && c.g < 0.15; });
  expect(reds, "red blossoms").toBeDefined();
});

it("the land: the trail climbs to a camp at ~45 m, the gorge drops under the bridge, and Api's summits stand up the valley with sky over them", () => {
  expect(campY).toBeGreaterThan(40);
  const mid = (BRIDGE.z0 + BRIDGE.z1) / 2;
  expect(land(0, mid) - riverBed(0)).toBeLessThan(2); // the gorge bottom, at the river
  for (let z = -103; z >= -121; z -= 1) { const p = TRAIL.reduce((a, b) => (Math.abs(b.z - z) < Math.abs(a.z - z) ? b : a)); expect(p.y - land(p.x, p.z), `the deck hangs clear at ${z}`).toBeGreaterThan(0.4); }
  // the massif, from the eye at camp: separate summits with saddles between, high but inside the picture (it used to fill it: no sky)
  const rise = (deg: number) => { let best = -9; const a = (deg * Math.PI) / 180; for (let r = 60; r < 750; r += 8) best = Math.max(best, (Math.atan2(land(Math.sin(a) * r, CAMP.z - Math.cos(a) * r) - campY - 2, r) * 180) / Math.PI); return best; };
  const sky = Array.from({ length: 21 }, (_, i) => rise(-20 + i * 2)); // the middle of the view
  expect(Math.max(...sky)).toBeGreaterThan(14); expect(Math.max(...sky)).toBeLessThan(27); expect(Math.max(...sky) - Math.min(...sky)).toBeGreaterThan(4);
  expect(TRAIL[TRAIL.length - 1].z).toBeLessThan(CAMP.z + CAMP.r);
  // and it is snow there: the terrain's colours include near-white
  const ground = meshes.find((m) => m.geometry.getAttribute("position").count > 100000)!;
  const col = ground.geometry.getAttribute("color");
  let white = 0; for (let i = 0; i < col.count; i += 7) if (col.getX(i) > 0.75 && col.getY(i) > 0.75 && col.getZ(i) > 0.8) white++;
  expect(white).toBeGreaterThan(500);
});

import { landColor, snowAt, terrain, TEAHOUSE, CHECKPOINTS, SNOW_START } from "./ch-break-scene";

it("S-snow: the land whitens as you climb: green/brown at the teahouse, patchy from mid-route, all white at camp", () => {
  const white = (hex: number) => { const c = new THREE.Color(hex); return c.r > 0.78 && c.g > 0.78 && c.b > 0.8; };
  expect(snowAt(terrain(TEAHOUSE.x, TEAHOUSE.z + 4), TEAHOUSE.x, TEAHOUSE.z + 4)).toBe(0);
  expect(white(landColor(terrain(-20, 0), 0.1, -20, 0))).toBe(false);
  for (let x = -9; x <= 9; x += 3) expect(white(landColor(campY + 0.1, 0.05, CAMP.x + x, CAMP.z + x * 0.5)), `camp ${x}`).toBe(true);
  // mid-route (around cp3-cp4): some ground white, some not
  const [, z3] = CHECKPOINTS[2];
  let w = 0, n = 0;
  for (let x = -20; x <= 20; x += 1) for (const z of [z3 - 40, z3 - 55, z3 - 70]) { n++; if (white(landColor(terrain(x, z), 0.1, x, z))) w++; }
  expect(w).toBeGreaterThan(n * 0.1); expect(w).toBeLessThan(n * 0.9);
});

it("S-snow: the forest stops below the snowline; stones and the trail turn white up high; flags and tents keep colour", () => {
  const trunks = inst.find((m) => m.geometry.getAttribute("position").count < 60 && m.count > 300 && m.count < 700)!;
  const p = new THREE.Vector3(), mm = new THREE.Matrix4();
  for (let i = 0; i < trunks.count; i++) { trunks.getMatrixAt(i, mm); p.setFromMatrixPosition(mm); expect(p.y, `tree ${i}`).toBeLessThan(SNOW_START + 1); }
  const flat = meshes.find((m) => m.geometry.getAttribute("position").count < 40000 && m.geometry.getAttribute("position").count > 8000 && !(m as THREE.InstancedMesh).isInstancedMesh && m.castShadow === false && m.geometry.getAttribute("color"))!;
  const pos = flat.geometry.getAttribute("position"), col = flat.geometry.getAttribute("color");
  let hi = 0, hiWhite = 0;
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > campY - 1.5) { hi++; if (col.getX(i) > 0.28 && col.getZ(i) >= col.getX(i)) hiWhite++; }
  expect(hiWhite).toBeGreaterThan(hi * 0.7); // the trail and its steps at camp: trodden snow, a cool grey you can follow on the white
  const flags = inst.find((m) => m.material && (m.material as THREE.MeshStandardMaterial).side === THREE.DoubleSide)!;
  const c = new THREE.Color(); flags.getColorAt(2, c); expect(c.r).toBeGreaterThan(c.b * 2); // still red, blue, green…
});

it("perf: the terrain casts no shadow, distant crowns are low-detail and don't cast, and the frame's triangles stay well under 800k", () => {
  const ground = meshes.find((m) => m.geometry.getAttribute("position").count > 100000)!;
  expect(ground.castShadow).toBe(false);
  const tris = (m: THREE.Mesh) => (m.geometry.index ? m.geometry.index.count : m.geometry.getAttribute("position").count) / 3 * ((m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1);
  const all = meshes.reduce((a, m) => a + tris(m), 0), casting = meshes.filter((m) => m.castShadow).reduce((a, m) => a + tris(m), 0);
  expect(all * 2 + casting).toBeLessThan(575000); // (with the characters: under 800k) main + AO + shadow passes, before the characters (~220k)
  const crowns = inst.filter((m) => m.count > 300 && m.geometry.getAttribute("position").count >= 60 && m.geometry.getAttribute("position").count <= 240);
  expect(crowns.length).toBe(2); // near (cast) and far (low-detail, no shadow)
  const [near, far] = crowns.sort((a, b) => b.geometry.getAttribute("position").count - a.geometry.getAttribute("position").count);
  expect(near.castShadow).toBe(true); expect(far.castShadow).toBe(false);
  expect(far.geometry.getAttribute("position").count).toBeLessThan(near.geometry.getAttribute("position").count);
});

it("the gorge bends out of sight both ways: from the bridge you look at rock, never down a straight slot into the sky; the river runs through all of it", () => {
  for (const side of [-1, 1]) for (const aim of [-6, -3, 0, 3, 6]) { // looking along it from the middle of the bridge, a little to either hand
    let top = -99; for (let d = 20; d < 110; d += 2) top = Math.max(top, land(side * d, RIVER_Z + aim * d / 60) - 0.12 * d); // over a line rising 7 degrees
    expect(top).toBeGreaterThan(20);
  }
  for (let x = -120; x <= 120; x += 5) expect(land(x, riverZ(x))).toBeLessThan(riverBed(x) + 0.9); // under water
});
