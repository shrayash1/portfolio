// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { buildTown, COLLIDERS, APPLY, CABINETS, SPAWN, BOUNDS, LIT, JUNCTIONS, groundY, SLAB, PARKED, PLAYER_CAR, LOOPS, carBox, RH } from "./ch8-scene";
import { startFleet, chapter8 } from "./ch8";
import { along, light } from "../engine/traffic";
import { districtsInView, isRoad } from "./ch8-districts";
import { RING } from "./ch8-edge";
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
  let hidden = 0; scene.traverse((x) => { if ((x as THREE.Mesh).isMesh && !x.visible) hidden++; }); // (the police cones, empty car models: not drawn)
  const lecture = count(t.lecture), shared = all - hidden - lecture - Object.values(per).reduce((a, b) => a + b, 0);
  console.info("ch8 draw calls", { ...per, shared, lecture, all });
  expect(per.dt).toBeLessThanOrEqual(14); // downtown
  expect(per.north).toBeLessThanOrEqual(9); expect(per.east).toBeLessThanOrEqual(9); // residential
  expect(per.south).toBeLessThanOrEqual(9); // the park
  expect(per.west).toBeLessThanOrEqual(10); // the gas and police stations
  expect(shared).toBeLessThanOrEqual(32); // cars by model (Kenney: ~10 kinds parked round town; the frame test counts what is in view), props by kind, debris, light bars, bulbs, cabinets, posters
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

it("the world is over 3x downtown's area: bounds, roads out to the ring, every prop on the map", () => {
  expect((BOUNDS.maxX - BOUNDS.minX) * (BOUNDS.maxZ - BOUNDS.minZ)).toBeGreaterThan(3 * 132 * 132 * 0.9);
  for (const p of RING) expect(isRoad(...p)).toBe(true); expect(isRoad(-60, -100)).toBe(true); expect(isRoad(-82, -82)).toBe(false);
  for (const p of PROPS) expect(p.x > BOUNDS.minX && p.x < BOUNDS.maxX && p.z > BOUNDS.minZ && p.z < BOUNDS.maxZ).toBe(true);
  expect(PROPS.length).toBeGreaterThan(150);
  expect(new Set(PROPS.map((p) => p.kind))).toEqual(new Set(["lamp", "sign", "hydrant", "mailbox", "trash", "bench", "fence", "chair", "meter", "sapling", "stall", "signal"])); // no tents: the lakeside campers became kit bushes and flowers
});

it("bounds and colliders: you start, apply and play on clear sidewalk inside the bounds; the cars and lanes start clear", () => {
  const spots: [number, number][] = [SPAWN, ...Object.values(APPLY), ...CABINETS.map(([x, z, ry]) => [x - Math.sin(ry), z - Math.cos(ry)] as [number, number])];
  for (const [x, z] of spots) {
    expect(inside(x, z), `${x},${z}`).toBe(false);
    expect(x > BOUNDS.minX && x < BOUNDS.maxX && z > BOUNDS.minZ && z < BOUNDS.maxZ).toBe(true);
  }
  expect(groundY(...SPAWN)).toBe(SLAB); expect(groundY(0, -20)).toBe(0); // the sidewalk stands a kerb above the road
  for (const [x, z, yaw] of [[PLAYER_CAR.x, PLAYER_CAR.z, PLAYER_CAR.yaw], ...PARKED]) expect(COLLIDERS.some((b) => b.intersectsBox(carBox(x, z, yaw))), `car at ${x},${z}`).toBe(false);
  for (const [k, l] of LOOPS.entries()) for (let s = 0; s < l.len; s += 2) { const p = along(l, s); expect(inside(p.x, p.z, 1), `loop ${k} at ${p.x},${p.z}`).toBe(false); expect(isRoad(p.x, p.z), `loop ${k} at ${p.x},${p.z}`).toBe(true); } // every lane is open road, all the way
});

it("12 junctions have lights (not the four corners), all on the shared cycle", () => {
  expect(JUNCTIONS).toHaveLength(16); expect(LIT).toHaveLength(12);
  expect(light("x", 1)).toBe("green");
});

it("the car you drive has its four wheels on the road (under its body), and smoke is soft cards, not the debris' chips", () => {
  const scene = new THREE.Scene(), t = buildTown(scene), f = startFleet(), me = f.cars[0];
  t.drawPlayerCar(me, { pitch: 0, roll: 0, heave: 0, spin: 1, steer: 0.3 });
  scene.updateMatrixWorld(true);
  let wheels: THREE.InstancedMesh | null = null;
  scene.traverse((o) => { const m = o as THREE.InstancedMesh; if (m.isInstancedMesh && m.count === 4 && m.parent?.visible && m.parent !== t.town) wheels = m; });
  expect(wheels, "the wheels are drawn").not.toBeNull();
  const w = wheels as unknown as THREE.InstancedMesh, hub = new THREE.Vector3(), mx = new THREE.Matrix4();
  w.geometry.computeBoundingBox(); const r = (w.geometry.boundingBox!.max.y - w.geometry.boundingBox!.min.y) / 2;
  for (let i = 0; i < 4; i++) { w.getMatrixAt(i, mx); hub.setFromMatrixPosition(mx); expect(Math.abs(hub.y - r)).toBeLessThan(0.08); } // the tyres touch the road
  const smoke = [{ x: 0, y: 1, z: 0, vx: 0, vy: 1, vz: 0, life: 1, span: 2, color: 0x555555, size: 0.3, kind: "smoke" as const, seed: 0.5, turn: 0 }];
  t.drawDebris(smoke); expect((t.puffs.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount).toBe(1); expect(t.puffs.mesh.visible).toBe(true); expect(t.debris.visible).toBe(false); // no chips for smoke
  t.drawDebris([{ ...smoke[0], kind: "glass" }]); expect(t.puffs.mesh.visible).toBe(false); expect(t.debris.count).toBe(1);
});

it("the bus shelter stands on the sidewalk, not in the street", async () => {
  const { BUS_STOP } = await import("./ch8-scene");
  for (const dx of [-2.1, 0, 2.1]) for (const dz of [-0.95, 0, 0.8]) expect(isRoad(BUS_STOP.x + dx, BUS_STOP.z + dz)).toBe(false);
});

it("no speed-limit sign or street furniture (lamps, signal poles, signs, hydrants, benches, bins) stands on the road", () => {
  const bad = PROPS.filter((p) => ["lamp", "signal", "sign", "hydrant", "bench", "trash"].includes(p.kind) && isRoad(p.x, p.z)).map((p) => `${p.kind}@${p.x},${p.z}`);
  expect(bad).toEqual([]);
});

it("parked cars keep a 0.3 m gap from each other, a building, and sit in the kerb lane (the garbage truck is never parked)", () => {
  const all: [number, number, number][] = [[PLAYER_CAR.x, PLAYER_CAR.z, PLAYER_CAR.yaw], ...PARKED, [-70.6, -37, 0]];
  const grow = (b: ReturnType<typeof carBox>) => b.clone().expandByVector(new THREE.Vector3(0.15, 0, 0.15));
  all.forEach(([x, z, yaw], i) => {
    all.slice(i + 1).forEach(([x2, z2, yaw2]) => expect(grow(carBox(x, z, yaw)).intersectsBox(grow(carBox(x2, z2, yaw2))), `${x},${z} vs ${x2},${z2}`).toBe(false));
    expect(COLLIDERS.some((b) => grow(carBox(x, z, yaw)).intersectsBox(b)), `${x},${z} vs a building`).toBe(false);
  });
  const f = startFleet(); expect(f.cars.filter((v) => !v.ai).every((v) => ![13, 14, 15].includes(v.model))).toBe(true); // no special truck in a parked slot
  for (const [x, z, yaw] of [[PLAYER_CAR.x, PLAYER_CAR.z, PLAYER_CAR.yaw], ...PARKED]) { // kerb lane: the car's outer side within 0.3 m of the kerb, parallel to the road
    const alongX = Math.abs(Math.sin(yaw)) > 0.5, off = (r: number) => Math.abs((alongX ? z : x) - r), R = [-60, -20, 20, 60].reduce((a, r) => (off(r) < off(a) ? r : a)), gap = Math.abs(RH - (off(R) + 0.95));
    expect(gap, `kerb gap at ${x},${z}`).toBeLessThan(0.3);
  }
});

it("walker vs cars: the exit spot after Get out, and a player beside any car (parked or moving), is outside every vehicle box", async () => {
  const { exitSpot } = await import("../engine/fleet");
  const f = startFleet(), R = 0.55, boxes = f.cars.map((v) => carBox(v.body.x, v.body.z, v.body.yaw, v.model));
  const inBox = (b: THREE.Box3, x: number, z: number) => x > b.min.x - R && x < b.max.x + R && z > b.min.z - R && z < b.max.z + R;
  expect(f.cars.some((v) => v.ai)).toBe(true); // moving traffic is among them
  for (const v of f.cars) {
    const own = carBox(v.body.x, v.body.z, v.body.yaw, v.model);
    const spot = exitSpot(v.body, [...COLLIDERS, own, ...boxes], BOUNDS, f.cars.map((o) => o.body));
    if (spot) expect(boxes.some((b) => inBox(b, spot[0], spot[1])), `exit from car ${v.id}`).toBe(false);
    // the car's body circles (r 1.0 at +-1.1 along its heading) lie inside its own box
    for (const s of [-1.1, 1.1]) { const x = v.body.x - Math.sin(v.body.yaw) * s, z = v.body.z - Math.cos(v.body.yaw) * s; expect(x > own.min.x && x < own.max.x && z > own.min.z && z < own.max.z).toBe(true); }
  }
});

it("arcade cabinets without a game are switched off, not blank white", () => {
  const scene = new THREE.Scene(), t = buildTown(scene), n = CABINETS.length - 2, c = new THREE.Color();
  t.tintCabinets(Array(n).fill(0xffffff), Array(n).fill(false));
  const tinted: THREE.InstancedMesh[] = [];
  scene.traverse((o) => { const m = o as THREE.InstancedMesh; if (m.isInstancedMesh && m.count === CABINETS.length && m.instanceColor) { m.getColorAt(0, c); if (c.r >= 1) tinted.push(m); } });
  expect(tinted).toHaveLength(2); // bodies and screens
  for (const m of tinted) for (let k = n; k < CABINETS.length; k++) { m.getColorAt(k, c); expect(Math.max(c.r, c.g, c.b)).toBeLessThan((m.material as THREE.Material).type === "MeshBasicMaterial" ? 0.1 : 0.4); } // the screens dark, the bodies a plain colour
});

it("the campus path is clear from the street up to the porch, which stands a step higher", async () => {
  const { CAMPUS_TREES, CAMPUS_BENCHES, WUST_DOOR } = await import("./ch8-campus");
  for (let z = SPAWN[1]; z > WUST_DOOR[1] + 0.5; z -= 0.25) for (const x of [-0.7, 0, 0.7]) { // (2.3 m between the middle columns)
    expect(COLLIDERS.some((b) => x > b.min.x - 0.35 && x < b.max.x + 0.35 && z > b.min.z - 0.35 && z < b.max.z + 0.35), `wall at ${x},${z}`).toBe(false);
    expect([...CAMPUS_TREES, ...CAMPUS_BENCHES].some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 1.2), `tree or bench at ${x},${z}`).toBe(false);
  }
  expect(groundY(0, -43)).toBeCloseTo(0.45); expect(groundY(0, -40.5)).toBeCloseTo(0.3); expect(groundY(0, -35)).toBe(SLAB);
});

it("nobody and nothing to pick up or use stands inside a wall", () => {
  const spots = [...chapter8.npcs.map((n, k) => ({ id: `npc-${k}`, position: n.position })), ...chapter8.interactables].filter((s) => s.id !== "car"); // (the car is its own collider)
  expect(spots.filter((s) => inside(s.position[0], s.position[2], 0.2)).map((s) => s.id)).toEqual([]);
});
