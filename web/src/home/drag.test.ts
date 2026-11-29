import { describe, expect, it } from "vitest";
import { dragIntent, grabOffset, overSlot } from "./drag";

describe("dragIntent", () => {
  it("waits until the pointer has moved a few pixels", () => {
    expect(dragIntent(3, 4, true)).toBe("pending");
  });
  it("turns the drum on a mostly sideways drag, on or off the front cartridge", () => {
    expect(dragIntent(30, 10, true)).toBe("turn");
    expect(dragIntent(-30, -20, false)).toBe("turn");
  });
  it("grabs the front cartridge on a mostly downward drag", () => {
    expect(dragIntent(5, 30, true)).toBe("grab");
  });
  it("does not grab on an upward drag or off the front cartridge", () => {
    expect(dragIntent(5, -30, true)).toBe("none");
    expect(dragIntent(5, 30, false)).toBe("none");
  });
});

describe("grabOffset", () => {
  const g = { base: 0, max: 120, w: 168 };
  it("follows the pointer down, held between the rest spot and the slot", () => {
    expect(grabOffset(0, 50, g).y).toBe(50);
    expect(grabOffset(0, 400, g).y).toBe(120);
    expect(grabOffset(0, -40, g).y).toBe(0);
  });
  it("starts from the hover lift so the cartridge does not jump", () => {
    expect(grabOffset(0, 10, { ...g, base: -14 }).y).toBe(-4);
  });
  it("leans a little sideways but never far enough to touch a neighbour", () => {
    const o = grabOffset(500, 50, g);
    expect(o.x).toBeCloseTo(168 * 0.06);
    expect(o.rz).toBe(5);
    expect(grabOffset(-500, 50, g).rz).toBe(-5);
  });
  it("springs back to zero when there is no drag", () => {
    expect(grabOffset(0, 0, g)).toEqual({ x: 0, y: 0, rz: 0 });
  });
});

describe("overSlot", () => {
  const slot = { left: 100, right: 300, top: 500, bottom: 510 };
  const cart = (dx: number, bottom: number) => ({ left: 116 + dx, right: 284 + dx, top: bottom - 200, bottom });
  it("is true when the cartridge's bottom reaches the slot opening", () => {
    expect(overSlot(cart(0, 505), slot)).toBe(true);
    expect(overSlot(cart(0, 460), slot)).toBe(true);
  });
  it("is false while the cartridge is still high above the slot", () => {
    expect(overSlot(cart(0, 380), slot)).toBe(false);
  });
  it("is false when the cartridge is beside the slot", () => {
    expect(overSlot(cart(400, 505), slot)).toBe(false);
  });
});
