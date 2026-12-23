import { expect, it } from "vitest";
import { frogY, order } from "./ch4-screens";

it("the frog falls through the floor until the collider is moved, then bounces on it", () => {
  const over = (fixed: boolean) => Array.from({ length: 80 }, (_, i) => frogY(i / 20, fixed));
  expect(Math.min(...over(false))).toBeLessThan(-40); expect(Math.min(...over(true))).toBeGreaterThanOrEqual(0); expect(Math.max(...over(true))).toBeGreaterThan(50);
});
it("the words come in the same order every round, then a different one each time, never losing a word", () => {
  const rounds = (fixed: boolean) => Array.from({ length: 8 }, (_, n) => order(n, fixed));
  expect(new Set(rounds(false).map(String)).size).toBe(1); expect(new Set(rounds(true).map(String)).size).toBeGreaterThan(4);
  for (const r of rounds(true)) expect([...r].sort()).toEqual([...order(0, false)].sort());
});
