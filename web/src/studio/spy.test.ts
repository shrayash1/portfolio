import { expect, test } from "vitest";
import { sectionAt } from "./spy";

test("the current section is the last one past the line", () => {
  expect(sectionAt([0, 900, 2000], 360, false)).toBe(0);
  expect(sectionAt([-900, 0, 1100], 360, false)).toBe(1);
  expect(sectionAt([-900, 360, 1100], 360, false)).toBe(1);
  expect(sectionAt([500, 900], 360, false)).toBe(0); // above everything: still the first
  expect(sectionAt([-3000, -900, 600], 360, true)).toBe(2); // a short last section never reaches the line
});
