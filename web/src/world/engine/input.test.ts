// @vitest-environment jsdom
import { expect, it } from "vitest";
import { createInput, stickVector } from "./input";

const ptr = (el: Element, type: string, id: number, x: number, y: number, pointerType = "touch") => {
  const e = new MouseEvent(type, { clientX: x, clientY: y, bubbles: true });
  Object.defineProperty(e, "pointerId", { value: id });
  Object.defineProperty(e, "pointerType", { value: pointerType });
  el.dispatchEvent(e);
};

it("stickVector clamps to the radius", () => {
  expect(stickVector(100, 0)).toEqual({ x: 1, y: 0 });
  expect(stickVector(25, 0)).toEqual({ x: 0.5, y: 0 });
});

it("releases keys on window blur", () => {
  const input = createInput(document.createElement("div"));
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "w" }));
  expect(input.state().move.y).toBe(1);
  window.dispatchEvent(new Event("blur"));
  expect(input.state().move.y).toBe(0);
  input.dispose();
});

it("lifting the stick finger leaves the look finger working", () => {
  const el = document.createElement("div");
  (el as any).setPointerCapture = () => {};
  const input = createInput(el);
  const w = window.innerWidth;
  ptr(el, "pointerdown", 1, w * 0.2, 300); // stick
  ptr(el, "pointerdown", 2, w * 0.8, 300); // look
  ptr(el, "pointermove", 1, w * 0.2 + 50, 300);
  expect(input.state().move.x).toBe(1);
  ptr(el, "pointerup", 1, w * 0.2 + 50, 300);
  expect(input.state().move.x).toBe(0);
  ptr(el, "pointermove", 2, w * 0.8 + 10, 310);
  expect(input.state().lookDX).toBe(10);
  expect(input.state().lookDY).toBe(10);
  input.consumeLook();
  expect(input.state().lookDX).toBe(0);
  input.dispose();
});

it("a mouse passing over the game doesn't turn the camera; a click gives it the mouse, Esc gives it back without opening the menu", () => {
  const el = document.createElement("div"), told: boolean[] = []; let held: Element | null = null, now = 1000;
  Object.defineProperty(document, "pointerLockElement", { configurable: true, get: () => held }); const clock = performance.now; performance.now = () => now;
  const hold = (e: Element | null) => { held = e; document.dispatchEvent(new Event("pointerlockchange")); };
  (el as any).requestPointerLock = () => hold(el);
  const input = createInput(el, (h) => told.push(h)), esc = () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  const move = (x: number) => { const e = new MouseEvent("pointermove", { clientX: 5, clientY: 5 }); Object.assign(e, {}); for (const [k, v] of Object.entries({ pointerId: 1, pointerType: "mouse", movementX: x, movementY: 0 })) Object.defineProperty(e, k, { value: v }); el.dispatchEvent(e); };
  move(40); expect(input.state().lookDX).toBe(0);
  ptr(el, "pointerdown", 1, 5, 5, "mouse"); ptr(el, "pointerup", 1, 5, 5, "mouse"); expect(told).toEqual([true]); expect(input.state().punch).toBe(false); // that click only takes the mouse
  move(10); expect(input.state().lookDX).toBeCloseTo(6); input.consumeLook();
  ptr(el, "pointerdown", 1, 5, 5, "mouse"); ptr(el, "pointerup", 1, 5, 5, "mouse"); expect(input.state().punch).toBe(true);
  hold(null); esc(); expect(told).toEqual([true, false]); expect(input.state().pause).toBe(false); move(10); expect(input.state().lookDX).toBe(0);
  now += 900; esc(); expect(input.state().pause).toBe(true);
  input.dispose(); performance.now = clock; delete (document as any).pointerLockElement;
});

it("only prevents default for scroll keys aimed at the body or the game element", () => {
  const el = document.createElement("div");
  document.body.append(el);
  const input = createInput(el);
  const btn = document.createElement("button");
  document.body.append(btn);
  const press = (t: Element) => { const e = new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true }); t.dispatchEvent(e); return e.defaultPrevented; };
  expect(press(btn)).toBe(false);
  expect(press(el)).toBe(true);
  input.dispose();
});
