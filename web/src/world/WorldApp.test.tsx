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
vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

import { WorldApp } from "./WorldApp";
import { chapter2 } from "./chapters/ch2";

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
