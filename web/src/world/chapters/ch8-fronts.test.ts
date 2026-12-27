import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { upper, WALL } from "./ch8-fronts";

describe("the windows on the blank walls", () => {
  it("stay on the brick there is: evenly spaced, centred on it, clear of the corner piers and the roof", () => {
    for (const [model, sides] of Object.entries(WALL)) for (const [turn, wall] of Object.entries(sides)) for (const h of [12, 14.6, 18]) {
      const at: [number, number, number][] = [], len = 14; upper((key, g, x, y) => { if (key === "sash") { g.computeBoundingBox(); at.push([x, y, g.boundingBox!.max.x]); } return g; }, 0, 0, 0, len, h, wall);
      const xs = [...new Set(at.map((a) => +a[0].toFixed(3)))].sort((a, b) => a - b), mid = len * wall[0], half = (len * wall[1]) / 2, gap = xs[1] - xs[0];
      expect(at.length, `${model} ${turn}`).toBeGreaterThan(3); expect((xs[0] + xs[xs.length - 1]) / 2).toBeCloseTo(mid); xs.slice(1).forEach((x, i) => expect(x - xs[i]).toBeCloseTo(gap, 2));
      for (const [x, y, w] of at) { expect(Math.abs(x - mid) + w + 0.17).toBeLessThan(half); expect(y).toBeLessThan(h - 0.9); }
    }
    expect(new THREE.Vector3(WALL.small[1][0] + WALL.small[3][0])).toMatchObject({ x: 0 }); // left and right are each other's mirror
  });
});
