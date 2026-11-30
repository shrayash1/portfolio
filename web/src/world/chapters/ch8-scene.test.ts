// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { buildTown, COLLIDERS, APPLY, CABINETS, SPAWN, BOUNDS, LIT, JUNCTIONS, groundY, SLAB, PARKED, PLAYER_CAR, LOOPS, carBox } from "./ch8-scene";
import { startFleet } from "./ch8";
import { light } from "../engine/traffic";
import { districtsInView, isRoad, ART } from "./ch8-districts";
import { PROPS } from "./ch8-scene";

vi.spyOn(console, "warn").mockImplementation(() => {}); // the figures fail to load in tests, on purpose
const noop: unknown = new Proxy(() => noop, { get: (_t, k) => (k === "canvas" ? document.createElement("canvas") : noop), apply: () => noop });
vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => noop as CanvasRenderingContext2D);
vi.mock("../engine/characters", () => ({ loadNpc: vi.fn(async () => { throw new Error("no models in tests"); }), loadAvatarActor: vi.fn(async () => { throw new Error("no"); }) }));

const inside = (x: number, z: number, r = 0.4) => COLLIDERS.some((b) => b.max.y > 0.3 && x > b.min.x - r && x < b.max.x + r && z > b.min.z - r && z < b.max.z + r);

it("draw calls: each district merges apart and stays small; the world-wide instanced meshes are few; the total holds (~150)", () => {
  const scene = new THREE.Scene(), t = buildTown(scene);
  t.drawCars(startFleet().cars);
  const count = (o: THREE.Object3D) => { let n = 0; o.traverse((x) => { if ((x as THREE.Mesh).isMesh) n++; }); return n; };
  const per = Object.fromEntries(Object.entries(t.groups).map(([d, g]) => [d, count(g!)]));
  let all = 0; scene.traverse((x) => { if ((x as THREE.Mesh).isMesh) all++; });
  const lecture = count(t.lecture), shared = all - lecture - Object.values(per).reduce((a, b) => a + b, 0);
  console.info("ch8 draw calls", { ...per, shared, lecture, all });
  expect(per.dt).toBeLessThanOrEqual(14); // downtown
  expect(per.north).toBeLessThanOrEqual(9); expect(per.east).toBeLessThanOrEqual(9); // residential
  expect(per.south).toBeLessThanOrEqual(9); // the park
  expect(per.west).toBeLessThanOrEqual(10); // the gas and police stations
  expect(shared).toBeLessThanOrEqual(24); // cars by model, props by kind, debris, light bars, bulbs, cabinets, posters
  expect(all).toBeLessThanOrEqual(110); // + sky and figures: under ~150 even with every district in view
  expect(t.lecture.visible).toBe(false);
  expect(() => { t.updateLights(0); t.updateLights(13); t.setLamps(1); t.damageShop(0, 3); t.damageShop(0, 0); t.cull(0, 0); t.drawDebris([]); t.drawBars([], 0); }).not.toThrow();
});

it("district culling: from downtown every district is near; from the far east the west is hidden", () => {
  expect(districtsInView(0, 0).sort()).toEqual(["dt", "east", "north", "south", "west"]);
  expect(districtsInView(105, 0)).not.toContain("west");
  const scene = new THREE.Scene(), t = buildTown(scene);
  t.cull(105, 0); expect(t.groups.west!.visible).toBe(false); expect(t.groups.far!.visible).toBe(true);
  t.cull(0, 0); expect(t.groups.west!.visible).toBe(true);
});

it("a shop front's damage moves its pieces and repairs them exactly", () => {
  const t = buildTown(new THREE.Scene()), r = t.parts[0].glass[0], a = t.merged[r.key].geometry.getAttribute("position").array as Float32Array;
  const before = Array.from(a.slice(r.start * 3, (r.start + r.count) * 3));
  t.damageShop(0, 1); expect(Array.from(a.slice(r.start * 3, (r.start + r.count) * 3))).not.toEqual(before);
  t.damageShop(0, 0); expect(Array.from(a.slice(r.start * 3, (r.start + r.count) * 3))).toEqual(before);
});

it("the world is about 3x downtown's area: bounds, roads out to the arterial, every prop on the map", () => {
  expect((BOUNDS.maxX - BOUNDS.minX) * (BOUNDS.maxZ - BOUNDS.minZ)).toBeGreaterThan(3 * 132 * 132 * 0.9);
  expect(isRoad(0, -ART)).toBe(true); expect(isRoad(-ART, 0)).toBe(true); expect(isRoad(-82, -82)).toBe(false);
  for (const p of PROPS) expect(p.x > BOUNDS.minX && p.x < BOUNDS.maxX && p.z > BOUNDS.minZ && p.z < BOUNDS.maxZ).toBe(true);
  expect(PROPS.length).toBeGreaterThan(150);
  expect(new Set(PROPS.map((p) => p.kind))).toEqual(new Set(["lamp", "sign", "hydrant", "mailbox", "trash", "bench", "fence", "chair", "meter"]));
});

it("bounds and colliders: you start, apply and play on clear sidewalk inside the bounds; the cars and lanes start clear", () => {
  const spots: [number, number][] = [SPAWN, ...Object.values(APPLY), ...CABINETS.map(([x, z, ry]) => [x - Math.sin(ry), z - Math.cos(ry)] as [number, number])];
  for (const [x, z] of spots) {
    expect(inside(x, z), `${x},${z}`).toBe(false);
    expect(x > BOUNDS.minX && x < BOUNDS.maxX && z > BOUNDS.minZ && z < BOUNDS.maxZ).toBe(true);
  }
  expect(groundY(...SPAWN)).toBe(SLAB); expect(groundY(0, -20)).toBe(0); // the sidewalk stands a kerb above the road
  for (const [x, z, yaw] of [[PLAYER_CAR.x, PLAYER_CAR.z, PLAYER_CAR.yaw], ...PARKED]) expect(COLLIDERS.some((b) => b.intersectsBox(carBox(x, z, yaw))), `car at ${x},${z}`).toBe(false);
  for (const l of LOOPS) for (const [x, z] of l.pts) expect(inside(x, z, 1)).toBe(false); // every lane is open road
});

it("12 junctions have lights (not the four corners), all on the shared cycle", () => {
  expect(JUNCTIONS).toHaveLength(16); expect(LIT).toHaveLength(12);
  expect(light("x", 1)).toBe("green");
});
