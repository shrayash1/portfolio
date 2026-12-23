import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { FIRST_DAY, IT_WORKS, POKHARA, RIDE, TRIP } from "./ch2-film";
import { chapter2 } from "./ch2";
import { fallsHeight, offRoad, ROAD } from "./ch2-falls";
import { IN_WORLD } from "../ui/film/gate";
import type { Hero, SequenceSpec, V3 } from "./types";

/** A stand-in for the player: remembers where a scene put him; everything else does nothing. */
const actor = () => {
  const pos = new THREE.Vector3(), h = { pos, y: 0, turn: 0, head: () => pos.clone().setY(pos.y + 1.6), yaw: () => h.turn, at: (x: number, z: number, yaw = 0, y = 0) => { pos.set(x, y, z); h.turn = yaw; }, walk: (x: number, z: number, v: number, dt: number) => { const d = Math.hypot(x - pos.x, z - pos.z), k = Math.min(1, (v * dt) / (d || 1)); pos.x += (x - pos.x) * k; pos.z += (z - pos.z) * k; return d < 0.01; }, follow: () => ({ pos: [pos.x, 2, pos.z + 4] as V3, look: [pos.x, 1.5, pos.z] as V3 }) };
  return new Proxy(h, { get: (t, k) => (k in t ? t[k as keyof typeof t] : () => undefined) }) as unknown as Hero;
};
const spots = (s: SequenceSpec) => { // every shot played through at 10 frames a second
  const h = actor(), out: number[] = [];
  for (const x of s.shots!) { x.start?.(h); const n = Math.ceil(x.dur * 10); for (let i = 0; i <= n; i++) { x.play?.(i / n, 0.1, h); for (const p of [x.cam, x.look]) out.push(...(typeof p === "function" ? p(i / n, h) : (p.flat() as number[]))); } }
  s.finish?.(h); return { h, out };
};

describe("Chapter 2's scenes", () => {
  it("each plays through even when nobody else has loaded, with the camera always somewhere real", () => {
    for (const s of [FIRST_DAY, IT_WORKS, RIDE, POKHARA, ...TRIP]) expect(spots(s).out.every(Number.isFinite), s.title ?? s.lines![0].text).toBe(true);
  });
  it("the opening ends where play starts, and says the line the gate used to", () => {
    const { h } = spots(FIRST_DAY); expect([h.pos.x, h.pos.z]).toEqual([chapter2.spawn.x, chapter2.spawn.z]);
    expect(FIRST_DAY.opening).toBe(true); expect(IN_WORLD.has(2)).toBe(true); expect(FIRST_DAY.lines![0].text).toBe(chapter2.interactables.find((i) => i.id === "t-spawn")!.thought);
  });
  it("the ride, the graduation and every trip stop bring him back to the gate, also when skipped", () => {
    const gate = chapter2.interactables.find((i) => i.id === "gate-friend")!.position, b = chapter2.bounds;
    for (const s of [RIDE, POKHARA, ...TRIP]) { const h = actor(); s.finish!(h); expect(Math.hypot(h.pos.x - gate[0], h.pos.z - gate[2]), s.title).toBeLessThan(3); expect(h.pos.x).toBeLessThan(b.maxX); }
  });
  it("after the lab's scene he stands by his own chair", () => {
    const { h } = spots(IT_WORKS), pc = chapter2.interactables.find((i) => i.id === "lab-pc")!; expect(Math.hypot(h.pos.x - pc.position[0], h.pos.z - pc.position[2])).toBeLessThan(0.2); expect(IT_WORKS.hidePlayer).toBe(true);
  });
  it("the hill road is level across its width, with the hill on one side and the valley on the other", () => {
    for (let i = 0; i <= 20; i++) { const p = ROAD.getPointAt(i / 20); expect(Math.abs(offRoad(p.x, p.z))).toBeLessThan(0.3); expect(Math.abs(fallsHeight(p.x, p.z))).toBeLessThan(0.35); }
    const p = ROAD.getPointAt(0.3); expect(fallsHeight(p.x - 40, p.z)).toBeGreaterThan(8); expect(fallsHeight(p.x + 60, p.z)).toBeLessThan(-5);
  });
});
