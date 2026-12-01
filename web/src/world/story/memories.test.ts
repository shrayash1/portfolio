import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { memories, MEMORY_TOTALS, memoryCount } from "./memories";
import { chapter1 } from "../chapters/ch1";
import { chapter3 } from "../chapters/ch3";
import { chapter4 } from "../chapters/ch4";
import { chapter6 } from "../chapters/ch6";
import { chapter7 } from "../chapters/ch7";
import { chapter8 } from "../chapters/ch8";
import { chapterBreak } from "../chapters/ch-break";
import { FINDS } from "../chapters/ch2-grounds";

it("every chapter hides 3-5 memories, and the tallies chapter select shows match them", () => {
  const n = (c: { interactables: { id: string }[] }) => c.interactables.filter((i) => i.id.startsWith("mem-")).length;
  const counts: Record<number, number> = { 1: n(chapter1), 2: Object.keys(FINDS).length, 3: n(chapter3), 4: n(chapter4), 5: n(chapterBreak), 6: n(chapter6), 7: n(chapter7), 8: n(chapter8) };
  expect(counts).toEqual(MEMORY_TOTALS);
  for (const v of Object.values(counts)) { expect(v).toBeGreaterThanOrEqual(3); expect(v).toBeLessThanOrEqual(5); }
});

it("a memory: found once (a toast with the count, a thought), kept, then just quiet", () => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
  const m = memories(9, [{ id: "a", at: [0, 0, 0], name: "A thing", thought: "Hm." }, { id: "b", at: [1, 0, 0], name: "B", thought: "Oh." }]);
  m.build(new THREE.Scene());
  const api = { toast: vi.fn(), thought: vi.fn(), sfx: vi.fn() } as never as Parameters<typeof m.handle>[1];
  expect(m.handle("mem-a", api)).toBe(true); expect(m.handle("mem-a", api)).toBe(true); expect(m.handle("tea", api)).toBe(false);
  expect((api as unknown as { toast: ReturnType<typeof vi.fn> }).toast).toHaveBeenCalledTimes(1);
  expect((api as unknown as { toast: ReturnType<typeof vi.fn> }).toast).toHaveBeenCalledWith("Memory 1/2 · A thing");
  expect(memoryCount(1).total).toBe(MEMORY_TOTALS[1]);
  vi.unstubAllGlobals();
});
