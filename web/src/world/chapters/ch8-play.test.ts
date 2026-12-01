import { expect, it, vi } from "vitest";
import { Course, Jump, JOG_PTS, RACE_PTS, RAMP } from "./ch8-play";
import { chapter8, thingsToDo, ch8State } from "./ch8";
import type { ChapterApi } from "./types";

it("a course: the first point starts the clock, the rest in order, back at the first is a lap; out of order counts nothing", () => {
  const c = new Course(RACE_PTS, 7);
  expect(c.step(0.1, ...RACE_PTS[2])).toBeNull(); // not from the start
  expect(c.step(0.1, ...RACE_PTS[0])).toBe("start");
  expect(c.step(5, ...RACE_PTS[3])).toBeNull();
  for (const k of [1, 2, 3, 4]) expect(c.step(5, ...RACE_PTS[k])).toBe("cp");
  expect(c.step(5, ...RACE_PTS[0])).toBe("lap"); expect(c.last).toBeCloseTo(30); expect(c.best).toBeCloseTo(30);
  expect(JOG_PTS).toHaveLength(8);
});

it("the ramp: fast along it over the crest launches; airborne a while; the landing scores (longer and higher is more); slow or across, nothing", () => {
  const j = new Jump();
  expect(j.step(1 / 60, { x: RAMP.x, z: RAMP.z, yaw: Math.PI / 2, speed: 5 })).toBeNull(); // too slow
  expect(j.step(1 / 60, { x: RAMP.x, z: RAMP.z, yaw: 0, speed: 20 })).toBeNull(); // across it
  expect(j.step(1 / 60, { x: RAMP.x, z: RAMP.z, yaw: Math.PI / 2, speed: 20 })).toBe("launch");
  let score: number | "launch" | null = null; for (let i = 0; i < 200 && typeof score !== "number"; i++) score = j.step(1 / 60, { x: RAMP.x + i * 0.3, z: RAMP.z, yaw: Math.PI / 2, speed: 20 });
  expect(typeof score).toBe("number"); expect(j.air).toBeGreaterThan(1); expect(j.dist).toBeGreaterThan(20); expect(j.best).toBe(score);
  const k = new Jump(); k.step(1 / 60, { x: RAMP.x, z: RAMP.z, yaw: Math.PI / 2, speed: 12 }); let s2: unknown = null; for (let i = 0; i < 200 && typeof s2 !== "number"; i++) s2 = k.step(1 / 60, { x: 0, z: 0, yaw: 0, speed: 12 });
  expect(s2 as number).toBeLessThan(score as number);
});

it("the park's things: hoops (the free throws), the jog trial toggles, the ducks come; all on the Things to do list", () => {
  const log: string[] = [];
  const api = { toast: vi.fn((t: string) => log.push(t)), thought: vi.fn(), sfx: vi.fn(), setMeter: vi.fn(), miniGame: vi.fn(async () => false) } as unknown as ChapterApi;
  chapter8.onInteract!("hoops8", api); expect(api.miniGame).toHaveBeenCalledWith("hoops");
  chapter8.onInteract!("jog", api); expect(ch8State().jogging).toBe(true); chapter8.onInteract!("jog", api); expect(ch8State().jogging).toBe(false);
  chapter8.onInteract!("ducks", api); expect(ch8State().played.fed).toBe(1);
  const todo = thingsToDo().map((d) => d.label).join(" | ");
  for (const w of ["Shoot hoops", "Jog round the lake", "Feed the ducks", "Street race", "Stunt ramp"]) expect(todo).toContain(w);
});
