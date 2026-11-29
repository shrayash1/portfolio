// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { buildTown, COLLIDERS, APPLY, CABINETS, SPAWN, BOUNDS, LIT, JUNCTIONS, groundY, SLAB, PARKED, PLAYER_CAR, LOOPS, carBox } from "./ch8-scene";
import { startFleet } from "./ch8";
import { light } from "../engine/traffic";

vi.spyOn(console, "warn").mockImplementation(() => {}); // the figures fail to load in tests, on purpose
const noop: unknown = new Proxy(() => noop, { get: (_t, k) => (k === "canvas" ? document.createElement("canvas") : noop), apply: () => noop });
vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => noop as CanvasRenderingContext2D);
vi.mock("../engine/characters", () => ({ loadNpc: vi.fn(async () => { throw new Error("no models in tests"); }), loadAvatarActor: vi.fn(async () => { throw new Error("no"); }) }));

const inside = (x: number, z: number, r = 0.4) => COLLIDERS.some((b) => b.max.y > 0.3 && x > b.min.x - r && x < b.max.x + r && z > b.min.z - r && z < b.max.z + r);

it("the town and the lecture room: merged and instanced, well under the draw-call budget (~150)", () => {
  const scene = new THREE.Scene(), t = buildTown(scene);
  t.drawCars(startFleet().cars);
  const drawn: THREE.Mesh[] = [];
  scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) drawn.push(o as THREE.Mesh); });
  for (const m of drawn) expect(m.geometry.getAttribute("position").count, "every bucket merged").toBeGreaterThan(0);
  expect(drawn.length).toBeLessThanOrEqual(40); // + the sky and ~14 figures in the game
  expect(drawn.filter((m) => m.castShadow).length).toBeLessThanOrEqual(10);
  expect(drawn.filter((m) => (m as THREE.InstancedMesh).isInstancedMesh)).toHaveLength(4); // every car, the light bulbs, the cabinets, their screens
  expect(t.lecture.visible).toBe(false); // only in the opening
  expect(() => { t.updateLights(0); t.updateLights(13); t.setLamps(1); }).not.toThrow();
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
