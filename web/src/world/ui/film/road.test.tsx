// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { buildRoad, drawRoad } from "./road";
import { RoadBackdrop } from "../RoadBackdrop";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const mockCtx = () => { const calls: string[] = []; const ctx: unknown = new Proxy({}, { get: (_, k: string) => (k === "createLinearGradient" || k === "createRadialGradient" ? () => ({ addColorStop() {} }) : (...a: unknown[]) => { void a; calls.push(k); }), set: () => true }); return { ctx: ctx as CanvasRenderingContext2D, calls }; };
afterEach(() => vi.unstubAllGlobals());

it("draws headless at several times (sky pre-rendered once, per-frame is cheap)", () => {
  const made = mockCtx(), make = () => ({ width: 0, height: 0, getContext: () => made.ctx });
  const r = buildRoad(640, 360, make);
  const before = made.calls.length;
  for (const t of [0, 7, 26, 60]) { const { ctx, calls } = mockCtx(); drawRoad(ctx, r, t); expect(calls).toContain("drawImage"); expect(calls.length).toBeLessThan(2500); }
  expect(before).toBeGreaterThan(0);
});

function mount(reduce: boolean) {
  const { ctx } = mockCtx();
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduced-motion") })); // the device's own setting never decides
  vi.stubGlobal("localStorage", { getItem: () => (reduce ? "off" : null) });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as never);
  const ids: number[] = [], raf = vi.fn((cb: FrameRequestCallback) => { void cb; ids.push(ids.length + 1); return ids.length; }), cancel = vi.fn();
  vi.stubGlobal("requestAnimationFrame", raf); vi.stubGlobal("cancelAnimationFrame", cancel);
  const host = document.createElement("div"), root = createRoot(host);
  act(() => root.render(<RoadBackdrop />));
  return { raf, cancel, unmount: () => act(() => root.unmount()) };
}

it("animates, pauses when hidden, cancels its rAF on unmount", () => {
  const m = mount(false);
  expect(m.raf).toHaveBeenCalledTimes(1);
  Object.defineProperty(document, "hidden", { value: true, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
  expect(m.cancel).toHaveBeenCalled();
  Object.defineProperty(document, "hidden", { value: false, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
  expect(m.raf).toHaveBeenCalledTimes(2);
  m.cancel.mockClear(); m.unmount();
  expect(m.cancel).toHaveBeenCalled();
});

it("motion switched off: one still frame, no animation loop", () => {
  const m = mount(true);
  expect(m.raf).not.toHaveBeenCalled();
  m.unmount();
});
