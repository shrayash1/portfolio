import { afterEach, expect, it, vi } from "vitest";
import { canSkip, loadProgress, nextChapter, pickChapter, saveProgress, saveSeen, sceneKey } from "./progress";
import { CHAPTERS } from "./chapters";

afterEach(() => vi.unstubAllGlobals());

it("survives a throwing localStorage", () => {
  const boom = () => { throw new Error("blocked"); };
  vi.stubGlobal("localStorage", { getItem: boom, setItem: boom });
  expect(loadProgress()).toEqual({ lastChapter: 1, done: [] });
  expect(() => saveProgress({ lastChapter: 2, done: [1] })).not.toThrow();
});

it("round-trips progress", () => {
  const m = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) });
  saveProgress({ lastChapter: 2, done: [1] });
  expect(loadProgress()).toEqual({ lastChapter: 2, done: [1] });
});

it("saveProgress keeps chapters done earlier", () => {
  const m = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) });
  saveProgress({ lastChapter: 1, done: [1] });
  saveProgress({ lastChapter: 2, done: [2] });
  expect(loadProgress()).toEqual({ lastChapter: 2, done: [1, 2] });
});

it("pickChapter falls back to 1 for an unknown saved chapter", () => {
  expect(pickChapter(1, { 1: {} })).toBe(1);
  expect(pickChapter(9, { 1: {} })).toBe(1);
  expect(pickChapter(2, { 1: {}, 2: {} })).toBe(2);
});

it("nextChapter is the following chapter only when it is registered and available", () => {
  expect(nextChapter(1, { 1: {}, 2: {} }, CHAPTERS)).toBe(2);
  expect(nextChapter(1, { 1: {} }, CHAPTERS)).toBeNull(); // not registered yet
  expect(nextChapter(5, { 5: {}, 6: {} }, CHAPTERS)).toBe(6); // The break → DarkMatter
  expect(nextChapter(6, { 6: {}, 7: {} }, CHAPTERS)).toBe(7); // DarkMatter → Take-off
  expect(nextChapter(8, { 8: {} }, CHAPTERS)).toBeNull();
});

it("migrates a save from before The break: DarkMatter's 5 becomes 6 (once; new saves are stamped)", () => {
  const m = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) });
  m.set("journey-progress", JSON.stringify({ lastChapter: 5, done: [1, 2, 3, 4, 5] }));
  expect(loadProgress()).toEqual({ lastChapter: 6, done: [1, 2, 3, 4, 6] });
  saveProgress({ lastChapter: 5, done: [5] }); // now 5 is The break
  expect(JSON.parse(m.get("journey-progress")!).v).toBe(2);
  expect(loadProgress()).toEqual({ lastChapter: 5, done: [1, 2, 3, 4, 5, 6] });
  m.set("journey-progress", JSON.stringify({ lastChapter: 2, done: [1, 2] })); // the live saves: nothing to move
  expect(loadProgress()).toEqual({ lastChapter: 2, done: [1, 2] });
});

it("M4: finishing a chapter saves the next one as where to carry on (or this one, if there is no next)", async () => {
  const { completed } = await import("./progress");
  expect(completed(3, 4)).toEqual({ lastChapter: 4, done: [3] });
  expect(completed(6, null)).toEqual({ lastChapter: 6, done: [6] });
});

it("a cutscene can be skipped only once it was watched and the next chapter is unlocked", () => {
  const m = new Map<string, string>(); vi.stubGlobal("localStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v) });
  const scene = { duration: 20.3, lines: [{ text: "My first real desk." }] }, k = sceneKey(scene);
  expect(canSkip(3, k, false)).toBe(false); // never seen
  saveSeen(3, k); expect(canSkip(3, k, false)).toBe(false); // seen, but the chapter isn't finished
  saveProgress({ lastChapter: 4, done: [3] }); expect(canSkip(3, k, false)).toBe(true);
  expect(canSkip(3, sceneKey({ ...scene, duration: 26 }), false)).toBe(false); // a scene made anew is a new scene
  expect(canSkip(4, k, false)).toBe(false); // another chapter's
  saveSeen(8, k); expect(canSkip(8, k, true)).toBe(true); // the last chapter has no next one to unlock
  m.set("journey-seen", "{broken"); expect(canSkip(3, k, false)).toBe(false); expect(() => saveSeen(3, k)).not.toThrow();
});
