// @vitest-environment jsdom
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ChapterSelect } from "./ChapterSelect";

it("with the live progress (done: [1, 2]), Ch.1-2 are Completed and Ch.3-7 are enabled", () => {
  const html = renderToStaticMarkup(<ChapterSelect done={[1, 2]} onPick={() => {}} onBack={() => {}} />);
  const tiles = html.split("<li ").slice(1);
  expect(tiles).toHaveLength(8);
  for (const i of [0, 1]) { expect(tiles[i]).toContain("Completed"); expect(tiles[i]).not.toContain("disabled"); }
  for (const i of [2, 3, 4, 5]) { expect(tiles[i]).not.toContain("disabled"); expect(tiles[i]).not.toContain("Completed"); }
  expect(tiles[4]).toContain("The break");
  expect(tiles[5]).toContain("The yeti");
  expect(tiles[6]).toContain("Take-off"); expect(tiles[6]).not.toContain("disabled"); // Ch.7 is built
});

it("an available chapter with no scene built yet shows Coming soon and can't be picked", () => {
  const tiles = renderToStaticMarkup(<ChapterSelect done={[1]} ready={[1, 2]} onPick={() => {}} onBack={() => {}} />).split("<li ").slice(1);
  for (const i of [0, 1]) expect(tiles[i]).not.toContain("disabled");
  for (const i of [2, 3, 4]) { expect(tiles[i]).toContain("disabled"); expect(tiles[i]).toContain("Coming soon"); }
});

import { vi, afterEach } from "vitest";
import { arrowTarget } from "./ChapterSelect";

afterEach(() => vi.unstubAllGlobals());
const stubMq = (match: (q: string) => boolean) => vi.stubGlobal("matchMedia", (q: string) => ({ matches: match(q) }));
const render = () => renderToStaticMarkup(<ChapterSelect done={[]} onPick={() => {}} onBack={() => {}} />);

it("renders 8 cards in the page-flip layout on PC and touch alike", () => {
  stubMq(() => false);
  expect(render().match(/class="tile"/g)).toHaveLength(8);
  expect(render()).toContain("tiles flip");
  stubMq((q) => q.includes("hover"));
  expect(render()).toContain("tiles flip");
  expect(render()).not.toContain("shelf");
});

it("motion is on whatever the device asks for; only the visitor's own switch adds the calm class", () => {
  stubMq((q) => q.includes("reduced-motion"));
  expect(render()).not.toContain("calm");
  vi.stubGlobal("localStorage", { getItem: () => "off" });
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

import { gridDistance, raiseFor } from "./ChapterSelect";
it("neighbour falloff: self full, nearest ~40%, next ~15%, rest none", () => {
  expect(gridDistance(5, 5, 4)).toBe(0);
  expect(gridDistance(5, 6, 4)).toBe(1);
  expect(gridDistance(5, 2, 4)).toBe(1); // diagonal
  expect(gridDistance(0, 7, 4)).toBe(3);
  expect([0, 1, 2, 3].map(raiseFor)).toEqual([1, 0.4, 0.15, 0]);
});
