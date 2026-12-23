// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { STEPS, PARTITION, buildLounge, LOUNGE_BOUNDS, SEAT_ROW, SEAT_AT, LOUNGE_DECOR } from "./ch7-lounge";

const noop: unknown = new Proxy(() => noop, { get: (_t, k) => (k === "canvas" ? document.createElement("canvas") : noop), apply: () => noop });
vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => noop as CanvasRenderingContext2D);

const inside = (x: number, z: number) => x > LOUNGE_BOUNDS.minX && x < LOUNGE_BOUNDS.maxX && z > LOUNGE_BOUNDS.minZ && z < LOUNGE_BOUNDS.maxZ;

it("the way to the plane: a ticket, the bag on the belt, the bag picked up past the scanner, the gate; every spot can be stood on", () => {
  expect(STEPS.map((s) => s.id)).toEqual(["check-in", "bag-drop", "bag-pick", "board"]);
  const { colliders } = buildLounge(new THREE.Scene());
  STEPS.forEach(({ at: [x, z] }, k) => {
    expect(inside(x, z)).toBe(true); expect(z > PARTITION).toBe(k < 2); // the first two before security, the rest past it
    expect(colliders.some((b) => b.min.y < 1 && x > b.min.x - 0.25 && x < b.max.x + 0.25 && z > b.min.z - 0.25 && z < b.max.z + 0.25)).toBe(false);
  });
});

it("security: nobody gets past the partition until the bag is on the belt; then the arch is the way, and the bag comes out the other side", () => {
  const l = buildLounge(new THREE.Scene()), free = () => { const xs: number[] = []; for (let x = LOUNGE_BOUNDS.minX; x < LOUNGE_BOUNDS.maxX; x += 0.1) if (!l.colliders.some((b) => b.min.y < 1 && x > b.min.x - 0.3 && x < b.max.x + 0.3 && PARTITION > b.min.z && PARTITION < b.max.z)) xs.push(x); return xs; };
  expect(free()).toEqual([]);
  expect(l.take()).toBe(false);
  l.send(); expect(free().length).toBeGreaterThan(2);
  l.step(1); expect(l.take()).toBe(false); // still in the scanner
  l.step(5); expect(l.take()).toBe(true); expect(l.take()).toBe(false);
});

it("your window seat is a chair in the row (facing the glass to the north), and the decor stands clear of the row", () => {
  expect((SEAT_AT[0] - SEAT_ROW.x0) / 0.75).toBeCloseTo(8); expect(SEAT_AT[1]).toBe(SEAT_ROW.z);
  for (const [, x, z] of LOUNGE_DECOR) {
    expect(x > LOUNGE_BOUNDS.minX && x < LOUNGE_BOUNDS.maxX && z > LOUNGE_BOUNDS.minZ && z < LOUNGE_BOUNDS.maxZ).toBe(true);
    expect(x < SEAT_ROW.x0 - 0.35 || x > SEAT_ROW.x1 + 0.35 || Math.abs(z - SEAT_ROW.z) > 0.8).toBe(true);
  }
});
