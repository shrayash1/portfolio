import { describe, expect, it } from "vitest";
import { Footfall } from "./footfall";
import { Soundscape } from "./ambience";
import { AudioEngine } from "./audio";
import { FakeAudioContext } from "./audio-fake";

const FPS = 60, dt = 1 / FPS;
/** A walk's foot height: in the air for half the cycle (a hump), planted for the other half. */
const stride = (t: number, T: number, phase: number) => 0.09 + 0.12 * Math.max(0, Math.sin(2 * Math.PI * (t / T + phase)));
const run = (secs: number, feet: (t: number) => [number, number]) => {
  const f = new Footfall(), plants: { t: number; foot: number }[] = [];
  for (let k = 0; k <= secs * FPS; k++) { const t = k * dt; for (const foot of f.update(feet(t), dt)) plants.push({ t, foot }); }
  return plants;
};

describe("footfall from the foot bones", () => {
  it("plants on the frame a foot touches down, alternating feet: 2 per walk cycle", () => {
    const T = 1.1;
    const plants = run(5 * T, (t) => [stride(t, T, 0), stride(t, T, 0.5)]);
    const cycle = plants.filter((p) => p.t >= T && p.t < 2 * T);
    expect(cycle).toHaveLength(2);
    expect(cycle.map((p) => p.foot).sort()).toEqual([0, 1]);
    // the left foot touches down at t = T/2 + kT (sin goes negative): each plant within a frame of it
    for (const p of plants.filter((q) => q.foot === 0)) {
      const k = Math.round((p.t - T / 2) / T);
      expect(Math.abs(p.t - (T / 2 + k * T))).toBeLessThanOrEqual(dt * 1.5);
    }
  });

  it("finds the bottom of a smooth curve too (a local minimum)", () => {
    const T = 0.7; // a jog
    const plants = run(4 * T, (t) => [0.1 + 0.07 * (1 + Math.cos(2 * Math.PI * t / T)), 0.1 + 0.07 * (1 - Math.cos(2 * Math.PI * t / T))]);
    expect(plants.filter((p) => p.t >= T && p.t < 3 * T)).toHaveLength(4);
  });

  it("no double steps through a walk-to-jog blend", () => {
    const w = (t: number) => Math.min(1, Math.max(0, (t - 2) / 0.25)); // a 0.25 s crossfade at t = 2
    const blend = (t: number, ph: number) => (1 - w(t)) * stride(t, 1.1, ph) + w(t) * stride(t, 0.7, ph + 0.13);
    const plants = run(5, (t) => [blend(t, 0), blend(t, 0.5)]);
    for (const foot of [0, 1]) {
      const ts = plants.filter((p) => p.foot === foot).map((p) => p.t);
      for (let i = 1; i < ts.length; i++) expect(ts[i] - ts[i - 1]).toBeGreaterThan(0.4);
    }
    expect(plants.filter((p) => p.t > 3).length).toBeGreaterThanOrEqual(5); // and it keeps stepping at the jog's pace
  });

  it("standing (idle sway of a few millimetres) plants nothing", () => {
    expect(run(5, (t) => [0.09 + 0.004 * Math.sin(t * 2), 0.09 + 0.004 * Math.cos(t * 1.7)])).toHaveLength(0);
  });
});

describe("the soundscape's footsteps", () => {
  const engine = () => { const ctx = new FakeAudioContext(); const a = new AudioEngine(() => ctx as unknown as AudioContext); a.unlock(); return a; };
  const walk = (s: Soundscape, speed: number, secs: number, seq: { t01: number } | null = null) => {
    for (let k = 0; k <= secs * FPS; k++) { const t = k * dt; s.update(dt, { x: 0, y: 0, z: 0, speed, talking: false, seq, feet: [stride(t, 1.1, 0), stride(t, 1.1, 0.5)] }); }
  };
  it("steps when the feet plant, at walking speed", () => {
    const s = new Soundscape(engine()); walk(s, 2.6, 2.2);
    expect(s.steps).toBeGreaterThanOrEqual(3); expect(s.steps).toBeLessThanOrEqual(4);
  });
  it("no steps near zero speed (turning on the spot, the blend into idle), nor while a scene plays and he stands in it; when he walks in one, they are heard", () => {
    const a = engine();
    const still = new Soundscape(a); walk(still, 0.3, 3);
    const seq = new Soundscape(a); walk(seq, 0, 3, { t01: 0.5 });
    const acting = new Soundscape(a); walk(acting, 1.4, 3, { t01: 0.5 }); expect(acting.steps).toBeGreaterThan(2);
    expect(still.steps).toBe(0); expect(seq.steps).toBe(0);
  });
});
