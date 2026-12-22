import { expect, it } from "vitest";
import { accelerate, bank, cadence, Landing, recentre, runShare, sprintK, SPRINT_V, turn, WALK_V } from "./gait";

const run = (v: { x: number; z: number }, wx: number, wz: number, s: number, air = false) => { for (let t = 0; t < s - 1e-9; t += 1 / 60) accelerate(v, wx, wz, 1 / 60, air); return Math.hypot(v.x, v.z); };
it("builds up to a walk in about a third of a second, to a sprint in under one, and stops without sliding", () => {
  const v = { x: 0, z: 0 };
  expect(run(v, 0, -WALK_V, 0.1)).toBeLessThan(1.2); expect(run(v, 0, -WALK_V, 0.3)).toBeCloseTo(WALK_V);
  expect(run(v, 0, -SPRINT_V, 0.6)).toBeCloseTo(SPRINT_V); expect(run(v, 0, 0, 0.6)).toBe(0);
});
it("a frame of no time, or a hair less, changes nothing (never NaN)", () => { for (const dt of [0, -0.004]) { const v = { x: 0, z: 0 }; accelerate(v, 0, 0, dt); expect(v).toEqual({ x: 0, z: 0 }); } });
it("hardly steers in the air", () => { const v = { x: 0, z: -5 }; run(v, 5, 0, 0.3, true); expect(v.z).toBeLessThan(-4); });
it("turns the short way, slower at a sprint, and leans into it", () => {
  expect(turn(3, -3, 1, 1 / 60)).toBeGreaterThan(0);
  expect(turn(0, 1, SPRINT_V, 1 / 60)).toBeLessThan(turn(0, 1, 1, 1 / 60));
  expect(bank(3, 6)).toBeGreaterThan(0); expect(Math.abs(bank(99, 7))).toBeLessThanOrEqual(0.16);
});
it("blends the walk into the run with a believable cadence at every speed", () => {
  expect(runShare(1.2)).toBe(0); expect(runShare(5)).toBe(1); expect(sprintK(WALK_V)).toBe(0); expect(sprintK(SPRINT_V)).toBe(1);
  for (let s = 0.6; s <= SPRINT_V; s += 0.2) { const c = cadence(s, 1.27, 3.1); expect(c).toBeGreaterThan(0.4); expect(c).toBeLessThan(2.4); }
});
it("the camera swings behind you only when you leave it alone, and never while you walk toward it", () => {
  expect(recentre(0, 1, 3, 0.5, 1 / 60)).toBe(0); expect(recentre(0, 1, 3, 3, 1 / 60)).toBeGreaterThan(0); expect(recentre(0, 3, 3, 3, 1 / 60)).toBe(0);
  expect(recentre(0, Math.PI / 2, 3, 9, 1 / 60)).toBe(0); // a sidestep stays a straight line
});
it("a landing dips and settles", () => { const l = new Landing(); l.hit(); let top = 0; for (let i = 0; i < 60; i++) top = Math.max(top, l.step(1 / 60)); expect(top).toBeGreaterThan(0.04); expect(top).toBeLessThan(0.16); expect(l.y).toBeLessThan(0.005); });
