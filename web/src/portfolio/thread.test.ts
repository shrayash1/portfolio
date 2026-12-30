import { expect, test } from "vitest";
import { sag, swing, threadPath, type Hung } from "./thread";

test("the thread passes through every card's point", () => {
  const d = threadPath([[0, 6], [50, 30], [100, 6]]);
  expect(d.startsWith("M0.0,6.0")).toBe(true);
  expect(d).toContain(" 50.0,30.0");
  expect(d.endsWith(" 100.0,6.0")).toBe(true);
  expect(sag(0.5, 26)).toBe(26);
});

test("a tug dips the card, pulls its neighbour down and settles", () => {
  const row: Hung[] = Array.from({ length: 4 }, () => ({ y: 0, v: 0, a: 0, w: 0 }));
  row[1].v = 90;
  let low = 0, moving = true, n = 0;
  while (moving && n++ < 1200) { moving = swing(row, 1 / 60); low = Math.max(low, row[2].y); }
  expect(low).toBeGreaterThan(0.3);
  expect(moving).toBe(false);
});
