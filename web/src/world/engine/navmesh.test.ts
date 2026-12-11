import { expect, it, vi } from "vitest";
import { loadNavigator, type Navigator } from "./navmesh";
import { newPed, stepPed } from "../chapters/ch8-sandbox";

const B = { minX: -10, maxX: 10, minZ: -10, maxZ: 10 };

it("no navigator on phones/Lite (the library is never imported), or if it fails", async () => {
  const build = vi.fn();
  expect(await loadNavigator(B, [], build, () => false)).toBeNull(); expect(build).not.toHaveBeenCalled();
  expect(await loadNavigator(B, [], () => Promise.reject(new Error("wasm")), () => true)).toBeNull();
  const nav: Navigator = { ms: 1, route: () => null, dispose() {} };
  expect(await loadNavigator(B, [], async () => nav, () => true)).toBe(nav);
});

it("a ped follows its waypoints; with none it keeps the old straight patrol", () => {
  const a = newPed([0, 0, 10, 0], 0.5); a.state = "flee"; a.fx = 1; a.fz = 0; a.nav = [[5, 5], [5, 9]];
  for (let k = 0; k < 600 && a.nav.length; k++) stepPed(a, 1 / 60);
  expect(a.nav).toHaveLength(0); expect(a.z).toBeGreaterThan(8.5); // went round via (5, 5)
  const b = newPed([0, 0, 10, 0], 0.5); const s0 = b.s; stepPed(b, 1 / 60); expect(b.s).not.toBe(s0); // unchanged patrol
});
