import { expect, it } from "vitest";
import { CYCLE, CRUISE, STOP_AT, LIMIT_MPH, light, makeLoop, along, newAi, stepTraffic, ranRed, Rules, targetSpeed } from "./traffic";
import { MPH } from "./car";

it("the lights cycle green, yellow, red, and are never green (or yellow) both ways at once", () => {
  expect(light("x", 0)).toBe("green"); expect(light("x", 10)).toBe("yellow"); expect(light("x", 13)).toBe("red");
  expect(light("z", 0)).toBe("red"); expect(light("z", 13)).toBe("green"); expect(light("z", 22)).toBe("yellow");
  for (let t = 0; t < CYCLE * 2; t += 0.25) {
    expect(light("x", t) === "red" || light("z", t) === "red").toBe(true);
    expect(light("x", t)).toBe(light("x", t + CYCLE));
  }
});

it("a loop is a right-turning lane on the right of its streets", () => {
  const l = makeLoop([[-20, -20], [20, -20], [20, 20], [-20, 20]], 2.5);
  expect(l.pts[0]).toEqual([-17.5, -17.5]); // inside the block, on the right of travel
  expect(l.len).toBeCloseTo(4 * 35);
  const p = along(l, 5); expect(p.x).toBeCloseTo(-12.5); expect(p.z).toBeCloseTo(-17.5); expect(p.dx).toBeCloseTo(1);
  expect(along(l, l.len + 5).x).toBeCloseTo(-12.5); // wraps
});

it("an AI car stops at its line on red, waits, and goes on green", () => {
  const l = makeLoop([[-60, -20], [60, -20], [60, 20], [-60, 20]], 2.5), J: [number, number][] = [[0, -20]];
  const a = newAi(l, 20); // 20 m along: x = -37.5, heading +x toward the junction at x = 0
  let t = 13; // x is red
  for (let k = 0; k < 60 * 8; k++) { stepTraffic([a], J, t, 1 / 60); t = 13 + Math.min(k / 60, 7); } // stay inside the red (13..20)
  expect(a.speed).toBeLessThan(0.2);
  expect(a.body.x).toBeGreaterThan(-STOP_AT - 1.5); expect(a.body.x).toBeLessThan(-STOP_AT + 0.6); // at its line
  for (let k = 0; k < 60 * 6; k++) stepTraffic([a], J, 0.5 + k / 60, 1 / 60); // green
  expect(a.body.x).toBeGreaterThan(5); // through the junction
});

it("AI cars keep their distance, from each other and from the player", () => {
  const l = makeLoop([[-60, -20], [60, -20], [60, 20], [-60, 20]], 2.5);
  const a = newAi(l, 20), b = newAi(l, 40);
  b.speed = 0; b.wait = 99; // b is stuck
  for (let k = 0; k < 60 * 6; k++) stepTraffic([a, b], [], 0, 1 / 60);
  const gap = b.body.x - a.body.x;
  expect(gap).toBeGreaterThan(5.5); expect(gap).toBeLessThan(9);
  expect(targetSpeed({ x: 0, z: 0, dx: 1, dz: 0 }, [], 0, [{ x: 7.5, z: 0.5 }])).toBeLessThan(1); // someone right ahead
  expect(targetSpeed({ x: 0, z: 0, dx: 1, dz: 0 }, [], 0, [{ x: 7.5, z: 5 }])).toBe(CRUISE); // the other lane
});

it("running a red: entering a junction box while that direction is red; not on green, not across inside it", () => {
  const J: [number, number][] = [[0, 0]];
  expect(ranRed({ x: -6.2, z: 2.5 }, { x: -5.8, z: 2.5 }, J, 13)).toBe(true); // along x, x red
  expect(ranRed({ x: -6.2, z: 2.5 }, { x: -5.8, z: 2.5 }, J, 1)).toBe(false); // x green
  expect(ranRed({ x: 2.5, z: -6.2 }, { x: 2.5, z: -5.8 }, J, 1)).toBe(true); // along z while z is red
  expect(ranRed({ x: -3, z: 2.5 }, { x: -2, z: 2.5 }, J, 13)).toBe(false); // already inside
});

it("rules: red lights and speeding are tickets (speeding once per spell), each 60 s clean earns a star", () => {
  const r = new Rules(), mps = (mph: number) => mph / MPH;
  expect(r.step(0.1, { speed: mps(20), red: true })).toEqual(["red"]);
  expect(r.tickets).toBe(1);
  let ev: string[] = [];
  for (let k = 0; k < 120; k++) ev = ev.concat(r.step(1 / 30, { speed: mps(40), red: false }));
  expect(ev).toEqual(["speed"]); expect(r.tickets).toBe(2); // one ticket for the spell, not one per frame
  r.step(0.1, { speed: mps(LIMIT_MPH - 2), red: false }); // slowed down: it can catch you again
  ev = []; for (let k = 0; k < 60; k++) ev = ev.concat(r.step(1 / 30, { speed: mps(40), red: false }));
  expect(ev).toEqual(["speed"]);
  const g = new Rules(); ev = [];
  for (let k = 0; k < 125 * 10; k++) ev = ev.concat(g.step(0.1, { speed: mps(20), red: false }));
  expect(ev).toEqual(["star", "star"]); expect(g.stars).toBe(2);
  g.step(0.1, { speed: 5, red: true }); expect(g.stars).toBe(0); // a ticket ends the streak
  const parked = new Rules(); for (let k = 0; k < 700; k++) parked.step(0.1, { speed: 0, red: false }); expect(parked.stars).toBe(0); // only driving counts
});

it("a junction whose lights are knocked down is a 4-way stop: cars stop at the line, wait, then cross; nobody runs a red there", async () => {
  const { makeLoop: mk, newAi: na, stepTraffic: st, ranRed: rr, STOP_AT: SA } = await import("./traffic");
  const J: [number, number][] = [[0, 0]], loop = mk([[-60, 0], [60, 0], [60, 20], [-60, 20]], 2.5), a = na(loop, 30), dark = new Set([0]);
  let minSpeed = 99, crossed = false;
  for (let k = 0; k < 60 * 12; k++) { st([a], J, 1, 1 / 60, [], dark); const nearLine = Math.abs(Math.abs(a.body.x) - SA) < 2 && Math.abs(a.body.z) < 6; if (nearLine) minSpeed = Math.min(minSpeed, a.speed); if (a.body.x > 8 && Math.abs(a.body.z) < 6) crossed = true; }
  expect(minSpeed).toBeLessThan(0.4); expect(crossed).toBe(true); // green for x at t = 1, yet it stopped first
  expect(rr({ x: -7, z: 0 }, { x: -5, z: 0 }, J, 15, dark)).toBe(false); expect(rr({ x: -7, z: 0 }, { x: -5, z: 0 }, J, 15)).toBe(true); // (red for x at 15)
});
