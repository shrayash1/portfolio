import { expect, it } from "vitest";
import { apart } from "./apart";

it("every part is exactly home when together and fully away when apart", () => {
  for (const wait of [0, 0.2, 0.6]) { expect(apart(0, wait)).toBe(0); expect(apart(1, wait)).toBeCloseTo(1); }
  expect(apart(0.3, 0.5)).toBeLessThan(apart(0.3, 0));
});
