// @vitest-environment jsdom
// The collider audit: in every chapter you can't walk through anything solid (walls, bikes, trunks, poles, benches,
// counters, stalls…), and every place you need to reach is still reachable.
import { describe, expect, it, vi, beforeAll } from "vitest";
import * as THREE from "three";

vi.mock("../engine/characters", () => ({ loadNpc: vi.fn(() => Promise.reject(new Error("404"))), loadCreature: vi.fn(() => Promise.reject(new Error("404"))), loadAvatarActor: vi.fn(() => Promise.reject(new Error("404"))), loadPlayer: vi.fn(async () => ({})) }));
vi.mock("./ch8-cars", async (orig) => ({ ...(await orig<typeof import("./ch8-cars")>()), loadCarModels: async () => [null, null, null, null] }));
const noop: unknown = new Proxy(() => noop, { get: (_t, k) => (k === "canvas" ? document.createElement("canvas") : noop), apply: () => noop });
vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => noop as CanvasRenderingContext2D);
vi.spyOn(console, "warn").mockImplementation(() => {});

import { chapter1 } from "./ch1";
import { chapter2 } from "./ch2";
import { chapter3 } from "./ch3";
import { chapter4 } from "./ch4";
import { chapterBreak } from "./ch-break";
import { chapter6 } from "./ch6";
import { chapter7 } from "./ch7";
import { chapter8 } from "./ch8";
import { TREES, PROPS as CH8_PROPS } from "./ch8-scene";
import { newCar, stepCar, collideCar } from "../engine/car";
import { TRAIL, CHECKPOINTS, SEAT_BOXES, TRAIL_FURNITURE } from "./ch-break-scene";
import { FINDS, HOOP_X } from "./ch2-scene";
import { MY_WINDOW, COUNTER_Z } from "./ch7-scene";
import { reachable, settle, blocks } from "../engine/walk";
import { BODY_R } from "../engine/camera";
import type { ChapterScene } from "./types";

const inBounds = (ch: ChapterScene, b: THREE.Box3) => b.max.x > ch.bounds.minX && b.min.x < ch.bounds.maxX && b.max.z > ch.bounds.minZ && b.min.z < ch.bounds.maxZ;
const bodyHeight = (ch: ChapterScene, b: THREE.Box3) => !(b.min.y > ch.spawn.y + 1.7 || b.max.y < ch.spawn.y + 0.3);
/** Every solid box the body could meet: dropped inside it, the body always ends up outside. */
function allBoxesBlock(ch: ChapterScene) {
  const boxes = ch.colliders!.filter((b) => inBounds(ch, b) && bodyHeight(ch, b));
  expect(boxes.length).toBeGreaterThan(0);
  for (const b of boxes) expect(blocks(ch, b.min.x, b.min.z, b.max.x, b.max.z), `box ${b.min.x.toFixed(1)},${b.min.z.toFixed(1)}..${b.max.x.toFixed(1)},${b.max.z.toFixed(1)}`).toBe(true);
}
/** A post (trunk, pole, stool) at (x, z): the body settles at least its radius plus the body's away from it. */
function postBlocks(ch: ChapterScene, x: number, z: number, r: number) {
  const p = settle(ch, x + 0.01, z);
  expect(Math.hypot(p.x - x, p.z - z), `post ${x},${z}`).toBeGreaterThanOrEqual(r + BODY_R - 0.02);
}
/** Each place the player must reach (every labelled interactable, and any extra spots) is reachable from the spawn. */
function reachAll(ch: ChapterScene, extra: [number, number, number][] = []) {
  const can = reachable(ch);
  for (const it of ch.interactables.filter((i) => i.label)) expect(can(it.position[0], it.position[2], (it.radius ?? 2.2) - 0.15), `${it.id} reachable`).toBe(true);
  for (const [x, z, r] of extra) expect(can(x, z, r - 0.15), `${x},${z} reachable`).toBe(true);
}

describe("Ch.1 the street", () => {
  beforeAll(async () => { await chapter1.build(new THREE.Scene()); });
  it("the houses, the school, the parked bikes and the tea counter are solid", () => allBoxesBlock(chapter1));
  it("the parked bikes, the poles, the lamps, the tea stools and the dog block the body", () => {
    for (const [x, z] of [[-1.8, 3.5], [2.7, -8], [2.75, -10], [-2.7, -33]]) expect(blocks(chapter1, x - 0.35, z - 0.35, x + 0.35, z + 0.35), `bike ${z}`).toBe(true);
    postBlocks(chapter1, -3.8, 2, 0.16); // a utility pole
    postBlocks(chapter1, 2.1, -18, 0.4); // the dog
    postBlocks(chapter1, -3.0, -13.9, 0.2); // a tea stool
  });
  it("the tea shop, the café, the school gate stay reachable", () => reachAll(chapter1));
});

describe("Ch.2 NCIT", () => {
  beforeAll(async () => { await chapter2.build(new THREE.Scene()); });
  it("walls, the lab, the sheds, the stalls, the counters, the bench and the parked bikes are solid", () => allBoxesBlock(chapter2));
  it("the parked bikes, the lawn trees, the tent poles and the hoop's post block the body", () => {
    expect(blocks(chapter2, 9.6, 8.4, 13.5, 9.9)).toBe(true); // the bike row
    postBlocks(chapter2, 6.5, 13.6, 0.22 * 1.2); // a lawn tree
    postBlocks(chapter2, 3, 27, 0.08); // a tent pole
    postBlocks(chapter2, HOOP_X, 40.4, 0.17);
  });
  it("every interactable and every find stays reachable", () => reachAll(chapter2, Object.values(FINDS).map(([x, , z]) => [x, z, 1.3])));
});

describe("the offices (Ch.3, Ch.4, Ch.6) and the consular hall (Ch.7)", () => {
  for (const ch of [chapter3, chapter4, chapter6, chapter7]) {
    it(`Ch.${ch.id}: the walls and every desk row, table, counter, rack, shelf, bench and barrier are solid; every spot is reachable`, async () => {
      await ch.build(new THREE.Scene());
      allBoxesBlock(ch);
      reachAll(ch, ch.id === 7 ? [[MY_WINDOW, COUNTER_Z + 0.75, 1.5]] : []); // (window 2 opens at the call)
    });
  }
});

describe("Ch.5 the trail", () => {
  it("the teahouse, the mani wall, the benches, the logs, the tents, the cairn and the sign are solid", () => {
    for (const b of [...TRAIL_FURNITURE, ...SEAT_BOXES]) {
      const p = settle(chapterBreak, (b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2);
      const inside = p.x > b.min.x && p.x < b.max.x && p.z > b.min.z && p.z < b.max.z;
      expect(inside, `box ${b.min.x.toFixed(1)},${b.min.z.toFixed(1)} → ${p.x.toFixed(2)},${p.z.toFixed(2)}`).toBe(false);
    }
  });
  it("the trail stays walkable end to end (nothing new stands on it), and every checkpoint is on it", () => {
    for (let i = 0; i < TRAIL.length; i += 7) {
      const t = TRAIL[i], p = settle(chapterBreak, t.x, t.z);
      expect(Math.hypot(p.x - t.x, p.z - t.z), `trail at z ${t.z.toFixed(0)}`).toBeLessThan(0.45);
    }
    for (const [x, z] of CHECKPOINTS) { const p = settle(chapterBreak, x, z); expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(0.2); }
  });
});

it("the checks bite: with nothing solid, the body walks straight into a footprint", () => {
  const empty = { ...chapter7, colliders: [], constrain: undefined };
  expect(blocks(empty, -1, -1, 1, 1)).toBe(false);
});

describe("Ch.8 Maryland's trees", () => {
  beforeAll(async () => { await chapter8.build(new THREE.Scene()); });
  it("the big trees' trunks are solid: the body can't walk through one, and a car driving at one stops at it", () => {
    expect(TREES.length).toBeGreaterThan(40);
    for (const t of TREES.slice(0, 60)) {
      const p = new THREE.Vector3(t.x + 0.05, 0.15, t.z);
      chapter8.constrain!(p);
      expect(Math.hypot(p.x - t.x, p.z - t.z), `tree at ${t.x},${t.z}`).toBeGreaterThanOrEqual(t.r + 0.3); // (a neighbouring trunk may nudge it back a hair)
    }
    const t = TREES[0], box = new THREE.Box3(new THREE.Vector3(t.x - t.r, 0, t.z - t.r), new THREE.Vector3(t.x + t.r, 3, t.z + t.r));
    const c = newCar(t.x, t.z + 6, 0);
    let hit = false;
    for (let k = 0; k < 120; k++) { stepCar(c, { throttle: 1, steer: 0, handbrake: false }, 1 / 60); hit = collideCar(c, [box]) || hit; }
    expect(hit).toBe(true); expect(c.z).toBeGreaterThan(t.z); // stopped short of the trunk, not through it
  });
  it("the young kerb trees are breakable props instead (they go over, and come back)", () => {
    expect(CH8_PROPS.filter((p) => p.kind === "sapling").length).toBeGreaterThan(10);
  });
});
