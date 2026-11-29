import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { loadFinds, addFind } from "./finds";

let mem: Record<string, string> = {};
beforeEach(() => { mem = {}; vi.stubGlobal("localStorage", { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; } }); });
afterEach(() => vi.unstubAllGlobals());

it("counts each find once, per chapter, and keeps them between visits", () => {
  expect(loadFinds(2)).toEqual([]);
  expect(addFind(2, "usb")).toBe(1);
  expect(addFind(2, "usb")).toBe(1); // the same one again: no double count
  expect(addFind(2, "cat")).toBe(2);
  expect(addFind(3, "usb")).toBe(1); // another chapter's own list
  expect(loadFinds(2)).toEqual(["usb", "cat"]);
  expect(JSON.parse(mem["journey-finds"])).toEqual({ 2: ["usb", "cat"], 3: ["usb"] });
});

it("survives corrupt or blocked storage", () => {
  mem["journey-finds"] = "{nope";
  expect(loadFinds(2)).toEqual([]);
  expect(addFind(2, "usb")).toBe(1);
  const boom = () => { throw new Error("blocked"); };
  vi.stubGlobal("localStorage", { getItem: boom, setItem: boom });
  expect(loadFinds(2)).toEqual([]);
  expect(() => addFind(2, "key")).not.toThrow();
});
