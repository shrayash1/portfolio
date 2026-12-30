import { expect, test } from "vitest";
import { LAST, fade, place, scale, walk } from "./trail";

const v = { w: 1400, h: 700, ox: 1000, oy: 90, fx: 330, fy: 640, boards: [] };
test("at every stop its own board is life size, straight ahead of him and solid", () => {
  for (let i = 0; i <= LAST; i++) {
    expect(walk(i / LAST)).toBeCloseTo(i);
    const p = place(v, i, i); expect([p.s, p.x, p.y]).toEqual([1, v.fx, v.fy]); expect(fade(i, i)).toBe(1);
  }
});
test("what is ahead is smaller and higher, and what he passes is gone before it reaches the lens", () => {
  expect(scale(2, 0)).toBeLessThan(scale(1, 0)); expect(place(v, 0, 2).y).toBeLessThan(place(v, 0, 1).y);
  for (let at = 0; at <= LAST; at += 0.01) for (let i = 0; i <= LAST; i++) if (scale(i, at) === 0) expect(fade(i, at)).toBe(0);
  let last = 0; for (let p = 0; p <= 1; p += 0.005) { expect(walk(p)).toBeGreaterThanOrEqual(last); last = walk(p); }
});
