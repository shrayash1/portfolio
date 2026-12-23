// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

// a stand-in Game: records what the app asks of it
const h = vi.hoisted(() => ({ games: [] as { opts: { host: HTMLElement; onPause?: () => void }; start: ReturnType<typeof import("vitest").vi.fn>; setTime: ReturnType<typeof import("vitest").vi.fn> }[] }));
vi.mock("./engine/game", async () => {
  const { vi: v } = await import("vitest");
  return {
    Game: class {
      start = v.fn(async () => { this.opts.host.appendChild(document.createElement("canvas")); });
      setTime = v.fn(); setQuality = v.fn(); setLook = v.fn(); pause = v.fn(); resume = v.fn(); dispose = v.fn();
      interact() {} skip() {} continueMoment() {} miniGameWon() {} endMiniGame() {}
      constructor(public opts: { host: HTMLElement; onPause?: () => void }) { h.games.push(this as never); }
    },
  };
});
const cap = vi.hoisted(() => ({ on: false }));
vi.mock("./engine/capable", () => ({ isCapable: () => cap.on }));
vi.mock("./ui/film/gate", async (o) => ({ ...(await o<typeof import("./ui/film/gate")>()), IN_WORLD: new Set([1, 2, 3, 4, 5, 6, 7]) })); // (every chapter opens in its own world now; Chapter 8 stands in here for one with drawn films)
vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

import { WorldApp } from "./WorldApp";
import { chapter2 } from "./chapters/ch2";
import { store } from "./store";

let root: Root | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; document.body.replaceChildren(); });
const click = async (text: string) => {
  const b = [...document.querySelectorAll("button")].find((x) => x.textContent?.includes(text));
  if (!b) throw new Error("no button " + text);
  await act(async () => { b.click(); });
};

it("time of day: Auto keeps the chapter's own (Ch.2 morning); a picked time overrides; Auto again restores it", async () => {
  const el = document.createElement("div"); document.body.append(el);
  root = createRoot(el);
  await act(async () => { root!.render(<WorldApp />); });
  await click("Chapter select");
  await click("Chapter 2");
  await act(async () => { await Promise.resolve(); });
  const g = h.games.at(-1)!;
  expect(g.start).toHaveBeenCalledWith(chapter2);
  expect(chapter2.time).toBe("morning");
  expect(g.setTime).not.toHaveBeenCalled(); // Auto: the game keeps the chapter's morning
  await act(async () => { g.opts.onPause?.(); });
  await click("Golden hour");
  expect(g.setTime).toHaveBeenLastCalledWith("golden");
  await click("Auto");
  expect(g.setTime).toHaveBeenLastCalledWith("morning");
});

const saved = new Map<string, string>(); vi.stubGlobal("localStorage", { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => saved.set(k, v), removeItem: (k: string) => saved.delete(k) }); // (jsdom has none here)
const until = async (f: () => boolean) => { for (let i = 0; i < 100 && !f(); i++) await act(async () => { await new Promise((r) => setTimeout(r, 20)); }); }; // lazy chunks: poll, don't guess a delay
const finishChapter = async (seen = true) => {
  localStorage.setItem("journey-seen", JSON.stringify(seen ? ["8/film", "8/closing"] : ["8/film"]));
  const el = document.createElement("div"); document.body.append(el); root = createRoot(el);
  await act(async () => { root!.render(<WorldApp />); });
  await click("Chapter select"); await click("Chapter 8");
  if (cap.on) { await until(() => !!document.querySelector(".film")); await act(async () => { dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); }); } // skip the intro film first
  await act(async () => { await Promise.resolve(); });
  await act(async () => { store.set({ complete: true }); });
  await until(() => !!document.querySelector(".film.outro, .endcard"));
};

it("chapter end on a lite/touch device: the end card shows at once, no closing film", async () => {
  cap.on = false; await finishChapter();
  expect(document.querySelector(".film")).toBeNull();
  expect(document.querySelector(".endcard")).not.toBeNull();
});

it("chapter end on a capable device: the closing film plays first, skipping hands over to the end card", async () => {
  cap.on = true;
  const ctx = new Proxy({}, { get: (_, k: string) => (k === "createLinearGradient" || k === "createRadialGradient" ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
  HTMLCanvasElement.prototype.getContext = (() => ctx) as never;
  await finishChapter();
  expect(document.querySelector(".film.outro")).not.toBeNull();
  expect(document.querySelector(".endcard")).toBeNull();
  await act(async () => { dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
  expect(document.querySelector(".film")).toBeNull();
  expect(document.querySelector(".endcard")).not.toBeNull();
});

it("a film not watched before can't be skipped: no button, no hint, Esc and a tap do nothing", async () => {
  cap.on = true;
  const ctx = new Proxy({}, { get: (_, k: string) => (k === "createLinearGradient" || k === "createRadialGradient" ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
  HTMLCanvasElement.prototype.getContext = (() => ctx) as never;
  await finishChapter(false);
  const film = document.querySelector(".film.outro")!; expect(film.querySelector("button, .skiphint")).toBeNull();
  await act(async () => { dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); film.dispatchEvent(new Event("pointerdown", { bubbles: true })); });
  expect(document.querySelector(".film.outro")).not.toBeNull();
});
