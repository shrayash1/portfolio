import { expect, it } from "vitest";
import { newPed, stepPed, reactToCar, scare } from "./ch8-sandbox";
import { aggression, targetFor, exitsAround, roadGraph } from "../engine/police";
import { unitsFor } from "../engine/wanted";
import { LINES } from "./ch8-districts";

const car = (x: number, z: number, yaw: number, speed: number) => ({ x, z, yaw, speed, steer: 0, kx: 0, kz: 0 });

it("people and a car: a fast car bearing down from far enough: they leap clear, away from its path, then stand shaken; too close: no time", () => {
  const p = newPed([0, 0, 0, 20], 0); p.x = 0; p.z = -0.3; // on its path, a little to one side
  const c = car(20, 0, Math.PI / 2, 12); // coming along -x (yaw pi/2 faces -x) at 12 m/s, 20 m off
  expect(reactToCar([p], c)).toEqual([p]); expect(p.state).toBe("dodge");
  for (let t = 0; t < 0.5; t += 1 / 60) stepPed(p, 1 / 60);
  expect(Math.abs(p.z)).toBeGreaterThan(1.8); // clear of a ~2 m wide car's path
  expect(p.state).toBe("shaken");
  const q = newPed([0, 0, 0, 20], 0); q.x = 0; q.z = 0;
  expect(reactToCar([q], car(2.5, 0, Math.PI / 2, 12))).toEqual([]); expect(q.state).toBe("walk"); // 0.08 s out: no time
});

it("a slow car gets a glance; a crash sends people running from it", () => {
  const p = newPed([0, 0, 0, 20], 0); p.x = 0; p.z = 0;
  reactToCar([p], car(5, 3, 0, 2)); expect(p.state).toBe("walk"); expect(p.glance).toBeGreaterThan(0);
  stepPed(p, 0.1); expect(p.yaw).toBeCloseTo(p.face);
  scare([p], 3, 0, 20); expect(p.state).toBe("flee");
  const x0 = p.x; for (let k = 0; k < 30; k++) stepPed(p, 1 / 30); expect(p.x).toBeLessThan(x0 - 3); // away from the crash
});

it("police by stars: 1 follows behind (no contact), 2 boxes you in when you stop, 3+ goes for the rear corner; more units, spikes from 4, every exit at 5", () => {
  const p = car(0, 0, 0, 10); // facing -z
  expect(targetFor(1, 0, p)[1]).toBeCloseTo(14); // 14 m behind
  const stopped = car(0, 0, 0, 0), beside = targetFor(2, 0, stopped), nose = targetFor(2, 1, stopped);
  expect(Math.abs(beside[0])).toBeGreaterThan(2.5); expect(nose[1]).toBeLessThan(-4);
  const pit = targetFor(3, 0, p); expect(pit[1]).toBeGreaterThan(1.5); expect(Math.abs(pit[0])).toBeGreaterThan(0.8);
  expect([1, 2, 3, 4, 5].map(unitsFor)).toEqual([1, 1, 2, 3, 4]);
  expect(aggression(1)).toMatchObject({ follow: true, pit: 0, spikes: false }); expect(aggression(3).pit).toBe(1); expect(aggression(4)).toMatchObject({ pit: 2, spikes: true, exits: false }); expect(aggression(5).exits).toBe(true);
  const exits = exitsAround(roadGraph(LINES), { x: 0, z: -40 }); // mid-block on the street between two junctions
  expect(exits.length).toBeGreaterThanOrEqual(2); for (const e of exits) expect(e).toHaveLength(2);
});
