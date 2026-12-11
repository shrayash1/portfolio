// @vitest-environment jsdom
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ChapterSelect } from "./ChapterSelect";

it("with the live progress (done: [1, 2]), Ch.1-2 are Completed and Ch.3-7 are enabled", () => {
  const html = renderToStaticMarkup(<ChapterSelect done={[1, 2]} onPick={() => {}} onBack={() => {}} />);
  const tiles = html.split("<li").slice(1);
  expect(tiles).toHaveLength(8);
  for (const i of [0, 1]) { expect(tiles[i]).toContain("Completed"); expect(tiles[i]).not.toContain("disabled"); }
  for (const i of [2, 3, 4, 5]) { expect(tiles[i]).not.toContain("disabled"); expect(tiles[i]).not.toContain("Completed"); }
  expect(tiles[4]).toContain("The break");
  expect(tiles[5]).toContain("The yeti");
  expect(tiles[6]).toContain("Take-off"); expect(tiles[6]).not.toContain("disabled"); // Ch.7 is built
});

it("an available chapter with no scene built yet shows Coming soon and can't be picked", () => {
  const tiles = renderToStaticMarkup(<ChapterSelect done={[1]} ready={[1, 2]} onPick={() => {}} onBack={() => {}} />).split("<li").slice(1);
  for (const i of [0, 1]) expect(tiles[i]).not.toContain("disabled");
  for (const i of [2, 3, 4]) { expect(tiles[i]).toContain("disabled"); expect(tiles[i]).toContain("Coming soon"); }
});

import { vi, afterEach } from "vitest";
import { arrowTarget } from "./ChapterSelect";

afterEach(() => vi.unstubAllGlobals());
const stubMq = (match: (q: string) => boolean) => vi.stubGlobal("matchMedia", (q: string) => ({ matches: match(q) }));
const render = () => renderToStaticMarkup(<ChapterSelect done={[]} onPick={() => {}} onBack={() => {}} />);

it("renders 8 cards; touch gets the flip, PC the shelf", () => {
  stubMq(() => false);
  expect(render().match(/class="tile"/g)).toHaveLength(8);
  expect(render()).toContain("tiles flip");
  stubMq((q) => q.includes("hover"));
  expect(render()).toContain("tiles shelf");
});

it("reduced motion adds the calm class", () => {
  stubMq((q) => q.includes("reduced-motion"));
  expect(render()).toContain("calm");
});

it("arrow keys step to the next enabled card, clamped, other keys ignored", () => {
  const en = [true, true, false, true];
  expect(arrowTarget("ArrowRight", 0, en)).toBe(1);
  expect(arrowTarget("ArrowRight", 1, en)).toBe(3);
  expect(arrowTarget("ArrowRight", 3, en)).toBe(-1);
  expect(arrowTarget("ArrowLeft", 3, en)).toBe(1);
  expect(arrowTarget("a", 1, en)).toBe(-1);
});

it("click picks the chapter", async () => {
  const { createRoot } = await import("react-dom/client");
  const { act } = await import("react");
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const picked: number[] = [];
  const host = document.createElement("div");
  await act(async () => { createRoot(host).render(<ChapterSelect done={[]} onPick={(id) => picked.push(id)} onBack={() => {}} />); });
  await act(async () => { host.querySelectorAll<HTMLButtonElement>("button.tile")[0].click(); });
  expect(picked).toEqual([1]);
});

import { createRoot } from "react-dom/client";
import { act } from "react";
import { stepToward, wheelTarget, isClick, edgeVelocity, nearestStop, cardLook } from "./shelf-scroll";

it("stepToward converges, is frame-rate independent, never overshoots", () => {
  let a = 0, b = 0;
  for (let i = 0; i < 30; i++) a = stepToward(a, 1000, 1 / 60);
  for (let i = 0; i < 15; i++) b = stepToward(b, 1000, 1 / 30);
  expect(a).toBeCloseTo(b, 3);
  expect(a).toBeLessThan(1000);
  let c = 0, n = 0;
  while (c !== 1000 && n++ < 1000) c = stepToward(c, 1000, 1 / 60);
  expect(c).toBe(1000); expect(n).toBeLessThan(200);
});
it("wheel maps deltaY and deltaX to a clamped target", () => {
  expect(wheelTarget(100, 0, 50, 0, 1000)).toBe(150);
  expect(wheelTarget(100, 40, 5, 0, 1000)).toBe(140);
  expect(wheelTarget(100, 0, 3, 1, 1000)).toBe(148);
  expect(wheelTarget(10, 0, -50, 0, 1000)).toBe(0);
  expect(wheelTarget(990, 0, 50, 0, 1000)).toBe(1000);
});
it("drag over 5px is not a click", () => { expect(isClick(5)).toBe(true); expect(isClick(5.1)).toBe(false); });
it("edge drift ramps near the edges and is zero in the middle", () => {
  expect(edgeVelocity(500, 1000)).toBe(0);
  expect(edgeVelocity(0, 1000)).toBeLessThan(edgeVelocity(60, 1000));
  expect(edgeVelocity(0, 1000)).toBeLessThan(0);
  expect(edgeVelocity(1000, 1000)).toBeGreaterThan(edgeVelocity(940, 1000));
  expect(edgeVelocity(940, 1000)).toBeGreaterThan(0);
});
it("nearestStop and cardLook behave", () => {
  expect(nearestStop(130, [0, 100, 200])).toBe(100);
  expect(cardLook(0, 0).s).toBeGreaterThan(cardLook(2, 0).s);
  expect(cardLook(0, 1).x).not.toBe(cardLook(0, -1).x);
});

function mount(calm: boolean) {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  stubMq((q) => (q.includes("hover") ? true : calm && q.includes("reduced-motion")));
  const cbs = new Map<number, FrameRequestCallback>(); let id = 0, t = 0;
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => { cbs.set(++id, cb); return id; });
  vi.stubGlobal("cancelAnimationFrame", (i: number) => { cbs.delete(i); });
  let sl = 0;
  Object.defineProperty(HTMLElement.prototype, "scrollLeft", { configurable: true, get: () => sl, set: (v: number) => { sl = v; } });
  Object.defineProperty(HTMLElement.prototype, "scrollWidth", { configurable: true, get: () => 3000 });
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => 1000 });
  const host = document.createElement("div"); document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(<ChapterSelect done={[]} onPick={() => {}} onBack={() => {}} />));
  const ul = host.querySelector("ul")!;
  const frame = (ms = 16) => { t += ms; const q = [...cbs]; cbs.clear(); act(() => q.forEach(([, cb]) => cb(t))); };
  return { ul, root, cbs, frame, scroll: () => sl };
}

it("wheel eases scrollLeft over frames; unmount cancels the rAF", () => {
  const m = mount(false);
  m.ul.dispatchEvent(new WheelEvent("wheel", { deltaY: 400, bubbles: true, cancelable: true }));
  expect(m.cbs.size).toBe(1);
  m.frame(); const s1 = m.scroll();
  expect(s1).toBeGreaterThan(0); expect(s1).toBeLessThan(400);
  for (let i = 0; i < 10; i++) m.frame();
  expect(m.scroll()).toBeGreaterThan(s1);
  m.ul.dispatchEvent(new WheelEvent("wheel", { deltaX: 100, bubbles: true, cancelable: true }));
  expect(m.cbs.size).toBe(1);
  act(() => m.root.unmount());
  expect(m.cbs.size).toBe(0);
});

it("reduced motion: wheel scrolls instantly, no rAF loop", () => {
  const m = mount(true);
  m.ul.dispatchEvent(new WheelEvent("wheel", { deltaY: 250, bubbles: true, cancelable: true }));
  expect(m.scroll()).toBe(250); expect(m.cbs.size).toBe(0);
  act(() => m.root.unmount());
});
