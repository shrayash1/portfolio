import { expect, it } from "vitest";
import { Wanted, Arrest, starsFor, escapeTime, unitsFor, roadblocksFor, HEAT, fineFor } from "./wanted";
import { roadGraph, shortestPath, nearestNode, waypoint, driveTo, spawnNode, roadblockAt, pursuitTarget, type Line } from "./police";
import { newCar, stepCar } from "./car";

it("heat → stars: forgiving: one crash or smash is no star, a few are 1, a person knocked over is 1, more 2, hitting a police car is big", () => {
  expect(starsFor(0)).toBe(0);
  const w = new Wanted();
  w.add("crash"); w.add("prop"); expect(w.stars).toBe(0);
  w.add("crash"); expect(w.stars).toBe(1);
  w.add("pedestrian"); expect(w.stars).toBe(2); // a person knocked over: one more star each
  w.add("pedestrian"); expect(w.stars).toBe(3);
  const one = new Wanted(); one.add("pedestrian"); expect(one.stars).toBe(1);
  w.add("police"); expect(w.stars).toBe(3);
  for (let k = 0; k < 6; k++) w.add("police"); expect(w.stars).toBe(5);
  expect(starsFor(1e6)).toBe(5);
});

it("public things (lamp, signal, sign, hydrant, meter, bench) are a star on their own; repeat traffic offences add up", () => {
  const a = new Wanted(); a.add("public"); expect(a.stars).toBe(1);
  const b = new Wanted(); b.add("prop"); expect(b.stars).toBe(0);
  const c = new Wanted(); c.add("offence"); expect(c.stars).toBe(1); for (let k = 0; k < 4; k++) c.add("repeat"); expect(c.stars).toBe(2);
});

it("out of sight the stars blink (a search) and clear after 15-25 s; being seen restarts it; small heat fades with no stars", () => {
  expect(escapeTime(1)).toBe(8); expect(escapeTime(2)).toBe(12); expect(escapeTime(5)).toBe(24);
  const w = new Wanted(); w.add("pedestrian"); w.add("pedestrian"); // 2 stars
  for (let t = 0; t < 10; t += 0.1) w.step(0.1, false);
  expect(w.searching).toBe(true); expect(w.stars).toBe(2);
  w.step(0.1, true); expect(w.searching).toBe(false); // spotted: the search starts over
  let out = null; for (let t = 0; t < escapeTime(2) + 0.5 && !out; t += 0.1) out = w.step(0.1, false);
  expect(out).toBe("escaped"); expect(w.stars).toBe(0); expect(w.heat).toBe(0);
  const s = new Wanted(); s.heat = 10; s.step(1, false); expect(s.heat).toBeLessThan(10);
});

it("police per star: one following at 1 (a warning, no contact), then more units per star, roadblocks from 4", () => {
  expect([0, 1, 2, 3, 4, 5].map(unitsFor)).toEqual([0, 1, 1, 2, 3, 4]);
  expect([0, 1, 2, 3, 4, 5].map(roadblocksFor)).toEqual([0, 0, 0, 0, 1, 2]);
});

it("an arrest: 2 s stopped in a car beside a unit, or on foot with an officer within 2 m; never with no stars, never while moving", () => {
  const a = new Arrest(), f = { stars: 2, driving: true, speed: 0.5, unit: 4, officer: 99 };
  expect(a.step(1, f)).toBe(false); expect(a.step(1.1, f)).toBe(true);
  expect(a.step(3, { ...f, speed: 9 })).toBe(false); // still driving away
  expect(a.step(3, { ...f, stars: 0 })).toBe(false);
  const b = new Arrest(), foot = { stars: 3, driving: false, speed: 0, unit: 99, officer: 1.5 };
  b.step(1.5, foot); expect(b.step(0.6, foot)).toBe(true);
  expect(new Arrest().step(5, { ...foot, officer: 3 })).toBe(false);
  expect(fineFor(4)).toBeGreaterThan(fineFor(2));
});

const LINES: Line[] = [{ axis: "x", at: 0, from: -50, to: 50 }, { axis: "x", at: 40, from: -50, to: 50 }, { axis: "z", at: -50, from: 0, to: 40 }, { axis: "z", at: 50, from: 0, to: 40 }];

it("the road graph: junctions where streets cross, pieces between; the shortest way and the next waypoint follow the roads", () => {
  const g = roadGraph(LINES);
  expect(g.nodes).toHaveLength(4);
  const a = nearestNode(g, -50, 0), b = nearestNode(g, 50, 40);
  expect(shortestPath(g, a, b)).toHaveLength(3); // round a corner, not through the block
  const w = waypoint(g, -50, 0, 50, 40); expect(Math.hypot(w[0] - g.nodes[a][0], w[1] - g.nodes[a][1])).toBeGreaterThan(1); // on to the next junction
  expect(waypoint(g, 0, 0, 10, 2)).toEqual([10, 2]); // close: straight at you
});

it("a unit drives to its waypoint, backs out when stuck; spawns off-screen; a roadblock sits on the junction ahead", () => {
  const c = newCar(0, 0, 0), d = { stuck: 0, back: 0 };
  for (let k = 0; k < 180; k++) stepCar(c, driveTo(c, 30, 0, 1 / 60, d), 1 / 60);
  expect(c.x).toBeGreaterThan(3); // turned toward +x and went
  const s = newCar(0, 0, 0), sd = { stuck: 0, back: 0 };
  for (let k = 0; k < 120; k++) { driveTo(s, 0, -20, 1 / 60, sd); s.speed = 0; } // pinned
  expect(driveTo(s, 0, -20, 1 / 60, sd).throttle).toBe(-1);
  const g = roadGraph(LINES), rnd = () => 0.3;
  const n = spawnNode(g, -50, 0, rnd, [])!; expect(Math.hypot(n[0] + 50, n[1])).toBeGreaterThanOrEqual(60);
  expect(spawnNode(g, -50, 0, rnd, [], 500, 600)).toBeNull();
  const me = newCar(-30, 0, -Math.PI / 2); // heading +x along z = 0
  const rb = roadblockAt(g, me)!; expect(rb).toHaveLength(2); expect(rb[0][0]).toBe(50);
  expect(pursuitTarget(1, { ...me, speed: 10 })[0]).toBeGreaterThan(-30 + 9); // the second unit cuts in ahead
});
