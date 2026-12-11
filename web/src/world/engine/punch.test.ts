import { describe, expect, it } from "vitest";
import { PUNCH_DURATION, PUNCH_HIT_AT, Puncher, punchPose } from "./punch";
import { PUNCH_COOLDOWN } from "./reactions";

describe("punch curve", () => {
  it("starts and ends in guard with the clip's own pose back in charge", () => {
    for (const t of [0, PUNCH_DURATION]) { const p = punchPose(t, 1); expect(p.ext).toBeCloseTo(0); expect(p.blend).toBeCloseTo(0); expect(p.twist).toBeCloseTo(0); }
  });
  it("winds up (arm drawn back, torso turned away), peaks at full extension, holds briefly, then recovers", () => {
    expect(punchPose(0.06, 1).ext).toBeLessThan(-0.2);
    expect(Math.sign(punchPose(0.06, 1).twist)).toBe(-Math.sign(punchPose(0.2, 1).twist));
    let peak = 0, peakT = 0; for (let t = 0; t <= PUNCH_DURATION; t += 0.005) { const e = punchPose(t, 1).ext; if (e > peak) { peak = e; peakT = t; } }
    expect(peak).toBeCloseTo(1, 2); expect(peakT).toBeGreaterThanOrEqual(0.16); expect(peakT).toBeLessThanOrEqual(0.26);
    expect(punchPose(0.25, 1).ext).toBeGreaterThan(0.95); // the hold
    expect(punchPose(0.35, 1).ext).toBeLessThan(0.5); // follow-through, then back
    expect(punchPose(0.42, 1).ext).toBeLessThan(0.1);
  });
  it("a cross turns the torso further than a jab, the other way", () => {
    expect(Math.abs(punchPose(0.2, -1).twist)).toBeGreaterThan(Math.abs(punchPose(0.2, 1).twist));
    expect(Math.sign(punchPose(0.2, -1).twist)).toBe(-Math.sign(punchPose(0.2, 1).twist));
  });
  it("lands the hit with the fist fully out, inside the animation, and the cooldown matches the length", () => {
    expect(punchPose(PUNCH_HIT_AT, 1).ext).toBeGreaterThan(0.99);
    expect(PUNCH_HIT_AT).toBeGreaterThan(0); expect(PUNCH_HIT_AT).toBeLessThan(PUNCH_DURATION);
    expect(PUNCH_DURATION).toBeCloseTo(0.45, 2); expect(PUNCH_COOLDOWN).toBeGreaterThanOrEqual(PUNCH_DURATION - 1e-9);
  });
  it("the upper body is taken over smoothly (blend ramps in and out, full at the extension)", () => {
    expect(punchPose(0.025, 1).blend).toBeGreaterThan(0); expect(punchPose(0.025, 1).blend).toBeLessThan(1);
    expect(punchPose(0.17, 1).blend).toBe(1); expect(punchPose(0.41, 1).blend).toBeLessThan(1);
  });
});

describe("Puncher", () => {
  it("alternates left jab and right cross, hits exactly once per punch, and lasts 0.45 s", () => {
    const pu = new Puncher(), dt = 1 / 60, sides: number[] = [];
    for (let n = 0; n < 4; n++) {
      pu.start(); sides.push(pu.side);
      let hits = 0, t = 0; while (pu.active) { if (pu.step(dt)) { hits++; expect(t + dt).toBeGreaterThanOrEqual(PUNCH_HIT_AT - 1e-9); expect(t).toBeLessThan(PUNCH_HIT_AT + dt); } t += dt; }
      expect(hits).toBe(1); expect(t).toBeCloseTo(PUNCH_DURATION, 1);
    }
    expect(sides).toEqual([1, -1, 1, -1]);
  });
  it("is idle (no pose) until started", () => { const pu = new Puncher(); expect(pu.pose()).toBeUndefined(); expect(pu.step(0.1)).toBe(false); pu.start(); expect(pu.pose()?.side).toBe(1); });
});
