import { expect, it } from "vitest";
import { isCapable } from "./capable";

it("only a pointer device above Lite is capable", () => {
  expect(isCapable("standard", true)).toBe(true);
  expect(isCapable("ultra", true)).toBe(true);
  expect(isCapable("lite", true)).toBe(false); // Lite: never
  expect(isCapable("standard", false)).toBe(false); // touch: never
  expect(isCapable("high", false)).toBe(false);
});
