import { expect, it } from "vitest";
import { carHitsProp, newProp, stepProps, Debris, BREAK_SPEED, RESET_AFTER, DEBRIS_CAP } from "./props";
import { newCar } from "./car";

it("a car at 4 m/s or more knocks a prop over (in its direction); slower, the prop holds and stops the car", () => {
  const fast = newCar(0, 2.2, 0); fast.speed = BREAK_SPEED + 1; // driving -z into a lamp at the origin
  const p = newProp("lamp", 0, 0);
  expect(carHitsProp(fast, p)).toBe("break"); expect(p.down).toBe(true); expect(p.fz).toBeLessThan(0);
  expect(carHitsProp(fast, p)).toBeNull(); // already down
  const slow = newCar(0, 2.2, 0); slow.speed = BREAK_SPEED - 1; const q = newProp("hydrant", 0, 0);
  expect(carHitsProp(slow, q)).toBe("block"); expect(q.down).toBe(false); expect(slow.speed).toBeLessThan(1);
  expect(carHitsProp(newCar(10, 10, 0), newProp("bench", 0, 0))).toBeNull();
});

it("a broken prop comes back after 60 s, but only once it is off-screen", () => {
  const p = newProp("trash", 0, 0); p.down = true;
  stepProps([p], 1, () => true); expect(p.fall).toBeGreaterThan(0);
  for (let t = 0; t < RESET_AFTER; t += 1) stepProps([p], 1, () => false);
  expect(p.down).toBe(true); // still in view
  expect(stepProps([p], 0.1, () => true)).toEqual([p]); expect(p.down).toBe(false);
});

it("debris is a capped pool: past the cap, old bits are reused; bits fall and settle, smoke rises", () => {
  const d = new Debris(), rnd = () => 0.5;
  d.spawn(DEBRIS_CAP + 30, 0, 1, 0, 1, 0, 0xffffff, {}, rnd);
  expect(d.bits).toHaveLength(DEBRIS_CAP);
  for (let k = 0; k < 60; k++) d.step(1 / 60);
  expect(d.bits.every((b) => b.y >= 0.05)).toBe(true);
  const s = new Debris(4); s.spawn(1, 0, 1, 0, 0, 0, 0x888888, { kind: "smoke", life: 5 }, rnd); for (let k = 0; k < 60; k++) s.step(1 / 60);
  expect(s.bits[0].y).toBeGreaterThan(1.5);
  for (let k = 0; k < 400; k++) d.step(1 / 60); expect(d.live).toBe(0);
});
