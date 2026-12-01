import { expect, it } from "vitest";
import { newRace, raceStep, CONES, LOUNGE_BOUNDS, SEAT_ROW, DUTY_FREE } from "./ch7-lounge";

it("the trolley race: the first cone starts the clock, the cones in order make a lap, a skipped cone doesn't count", () => {
  const r = newRace();
  expect(raceStep(r, 0.1, 0, 0)).toBeNull(); expect(r.running).toBe(false);
  expect(raceStep(r, 0.1, ...CONES[0])).toBe("start");
  expect(raceStep(r, 1, ...CONES[2])).toBeNull(); // out of order: nothing
  for (const k of [1, 2, 3, 4]) expect(raceStep(r, 1, ...CONES[k])).toBe("cone");
  expect(raceStep(r, 1, ...CONES[0])).toBe("lap");
  expect(r.laps).toBe(1); expect(r.last).toBeCloseTo(6); expect(r.best).toBeCloseTo(6);
});

it("the cones, the seats and the shop are inside the lounge, the course clear of the seats and the shelves", () => {
  for (const [x, z] of CONES) {
    expect(x > LOUNGE_BOUNDS.minX && x < LOUNGE_BOUNDS.maxX && z > LOUNGE_BOUNDS.minZ && z < LOUNGE_BOUNDS.maxZ).toBe(true);
    expect(z - SEAT_ROW.z).toBeGreaterThan(2); expect(x).toBeLessThan(DUTY_FREE[0] - 0.4);
  }
});
