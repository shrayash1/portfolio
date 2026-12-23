import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { film, fitFov, sampleSequence } from "./sequence";
import { coverage, pick } from "./coverage";

describe("shot lists", () => {
  const f = film([
    { dur: 2, cam: [[0, 1, 0], [0, 3, 0]], look: [0, 0, -5], fov: [24, 30], fade: [1, 0] },
    { dur: 1, cam: [5, 1, 0], look: (u) => [5 + u, 1, -2], fov: 85, blur: 0.8, shake: 1, fade: [0, 0.5] },
  ], { lines: [{ at: 0.5, for: 1, who: "You", text: "Hi" }] });
  it("cuts from shot to shot with each one's own lens, and holds the last frame", () => {
    expect(f.duration).toBe(3);
    const a = sampleSequence(f, 0), b = sampleSequence(f, 1.999), c = sampleSequence(f, 2.001), z = sampleSequence(f, 99);
    expect([a.shot, b.shot, c.shot, z.shot]).toEqual([0, 0, 1, 1]); expect(a.fov).toBe(24); expect(b.fov).toBeCloseTo(30, 1); expect(c.fov).toBe(85);
    expect(b.pos.y).toBeCloseTo(3, 1); expect(c.pos.x).toBeCloseTo(5, 1); expect(z.t01).toBe(1);
  });
  it("fades up at the start and down at the end, and drops a line when its time is over", () => {
    expect(sampleSequence(f, 0).veil).toBe(1); expect(sampleSequence(f, 1.5).veil).toBe(0); expect(sampleSequence(f, 3).veil).toBe(1);
    expect(sampleSequence(f, 1).line?.text).toBe("Hi"); expect(sampleSequence(f, 1.8).line).toBeNull();
  });
  it("keeps the camera still when motion is switched off", () => expect(sampleSequence(f, 2.4, true).pos.toArray()).toEqual([5, 1, 0]));
  it("opens the lens on a narrow screen only", () => { expect(fitFov(35, 16 / 9)).toBe(35); expect(fitFov(35, 0.46)).toBeGreaterThan(55); expect(fitFov(35, 0.46)).toBeLessThan(75); });
  it("old one-move cutscenes still work", () => { const s = { points: [[0, 0, 0], [2, 0, 0]] as [number, number, number][], look: [[0, 0, -1]] as [number, number, number][], duration: 2 }; expect(sampleSequence(s, 2).pos.x).toBeCloseTo(2); expect(sampleSequence(s, 1).fov).toBeUndefined(); });
});
describe("conversation camera", () => {
  const me = new THREE.Vector3(0, 1.6, 0), you = new THREE.Vector3(0, 1.6, -2);
  it("never crosses the line between the two, whoever is speaking", () => {
    for (const side of [1, -1] as const) { // the world side of the line is the same in both directions
      const a = coverage("over", me, you, side), b = coverage("over", you, me, -side as 1 | -1), c = coverage("close", me, you, side);
      expect(Math.sign(a.pos.x)).toBe(Math.sign(b.pos.x)); expect(Math.sign(a.pos.x)).toBe(Math.sign(c.pos.x));
    }
  });
  it("looks at the speaker from beyond the listener's shoulder, and comes closer later", () => {
    const o = coverage("over", me, you, 1), c = coverage("close", me, you, 1);
    expect(o.pos.z).toBeLessThan(-2); expect(o.look.distanceTo(me)).toBeLessThan(0.2); expect(c.pos.distanceTo(me)).toBeLessThan(o.pos.distanceTo(me));
    expect(pick(0, 5)).toBe("two"); expect(pick(0, 1)).toBe("over"); expect(pick(4, 5)).toBe("close");
  });
});
