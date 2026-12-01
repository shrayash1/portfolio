import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { CabShift, FOOD, TOW, type Spot } from "./ch8-cab";
import { chapter8, thingsToDo, JOB_SPOTS, FOOD_FROM, FOOD_TO, TOW_FROM, GARAGE, ch8State } from "./ch8";
import { pushOut, BODY_R } from "../engine/camera";
import type { ChapterApi } from "./types";

const seq = (xs: number[]) => { let i = 0; return () => xs[i++ % xs.length]; };
const go = (s: CabShift, to: Spot, secs: number) => { const ev = []; for (let t = 0; t < secs; t += 0.1) ev.push(...s.step(0.1, { x: to[0], z: to[1], speed: 0 }, false)); return ev; };

it("food delivery and tow jobs run in the cab's frame: their own pickups and drops, words and card", () => {
  const f = new CabShift([[0, 0]], seq([0.3, 0.6]), [0, 0], FOOD(FOOD_FROM, FOOD_TO));
  expect(FOOD_FROM).toContainEqual(f.target()); const inEv = go(f, f.target()!, 1);
  expect(inEv.some((e) => e.boarded && e.line?.who === "Order")).toBe(true); expect(FOOD_TO).toContainEqual(f.target());
  const paid = go(f, f.target()!, 1).find((e) => e.paid !== undefined)!; expect(paid.line?.who).toBe("Customer");
  expect(f.summary().title).toBe("Delivery shift over"); expect(f.summary().sub).toMatch(/^1 delivery/);
  const t = new CabShift([[0, 0]], seq([0.2]), [0, 0], TOW(TOW_FROM, GARAGE));
  go(t, t.target()!, 1); expect(t.target()).toEqual(GARAGE); expect(t.hud().label).toMatch(/^Tow \$/);
});

it("the jobs start on foot (the café, the garage), the map lists things to do, and the start spots are reachable", () => {
  const api = { toast: vi.fn() } as unknown as ChapterApi;
  expect(chapter8.onInteract!("job-food", api)).toBe(true); expect(ch8State().pending).toBe("food");
  expect(chapter8.onInteract!("job-tow", api)).toBe(true); expect(ch8State().pending).toBe("tow");
  const todo = thingsToDo().map((d) => d.label);
  for (const w of ["Apply for jobs", "Arcade side quests", "Drive a cab", "Deliver food", "Tow broken-down cars", "Hidden memories"]) expect(todo.some((l) => l.startsWith(w))).toBe(true);
  expect(chapter8.minimap!.todo).toBeTruthy();
  for (const [x, z] of Object.values(JOB_SPOTS)) { const p = new THREE.Vector3(x, 0, z); pushOut(p, chapter8.colliders!, BODY_R); expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(1); }
});
