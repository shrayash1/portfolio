// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { Minimap, toMap } from "./minimap";

vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null); // jsdom has no 2D canvas
const spec = { extent: 72, roads: [{ x0: -6, z0: -66, x1: 6, z1: 66, w: 0 }], dots: () => [] };

it("a small round corner map: a fixed square size (≤ 180 px), a crisp canvas (size × devicePixelRatio)", () => {
  vi.stubGlobal("devicePixelRatio", 2);
  const host = document.createElement("div"); host.className = "gamehost"; document.body.append(host);
  const m = new Minimap(host, spec);
  const st = getComputedStyle(m.el), w = parseFloat(st.width), h = parseFloat(st.height);
  expect(w).toBeGreaterThan(80); expect(w).toBeLessThanOrEqual(180); expect(h).toBe(w);
  expect(m.canvas.width).toBe(w * 2); expect(m.canvas.height).toBe(w * 2);
  expect(m.canvas.parentElement).toBe(m.el);
  m.dispose(); vi.unstubAllGlobals();
});

it("hidden until shown, and hidden again on hide() or update(visible = false) (cutscenes, cards, dialogue)", () => {
  const m = new Minimap(document.createElement("div"), spec, 120);
  expect(m.el.hidden).toBe(true);
  m.update(1, 0, 0, 0, true); expect(m.el.hidden).toBe(false);
  m.update(1, 0, 0, 0, false); expect(m.el.hidden).toBe(true);
  m.update(1, 0, 0, 0, true); m.hide(); expect(m.el.hidden).toBe(true);
  expect(toMap(0, 0, 72, 120)).toEqual([60, 60]); expect(toMap(72, -72, 72, 120)).toEqual([120, 0]);
});

it("follows the screen: past the phone breakpoint (a resize, a turned phone) it refits to the phone size", () => {
  let touch = false;
  vi.stubGlobal("matchMedia", () => ({ matches: touch }));
  const m = new Minimap(document.createElement("div"), spec);
  expect(m.el.style.width).toBe("160px");
  touch = true; m.update(1, 0, 0, 0, true);
  expect(m.el.style.width).toBe("116px"); expect(m.canvas.width).toBe(116 * (devicePixelRatio || 1));
  vi.unstubAllGlobals();
});

it("drawIcon: a colour chip first, then the glyph (skipped without an icon)", async () => {
  const { drawIcon } = await import("./minimap");
  const calls: string[] = [], g = new Proxy({}, { get: (_t, k) => (..._a: unknown[]) => { calls.push(String(k)); }, set: () => true }) as unknown as CanvasRenderingContext2D;
  drawIcon(g, undefined, 10, 10, 8, "#fff"); expect(calls).toContain("arc"); expect(calls).not.toContain("scale");
});
