// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { watchScroll } from "./scrollWatch";

afterEach(() => { vi.unstubAllGlobals(); });

it("sends the scroll event when the browser did not, and only once per move", () => {
  let frame: () => void = () => {};
  vi.stubGlobal("requestAnimationFrame", (f: () => void) => { frame = f; return 1; });
  vi.stubGlobal("cancelAnimationFrame", () => {});
  vi.stubGlobal("scrollY", 0);
  const heard = vi.fn();
  addEventListener("scroll", heard);
  const stop = watchScroll();
  frame(); expect(heard).toHaveBeenCalledTimes(0);
  vi.stubGlobal("scrollY", 500);
  frame(); frame(); expect(heard).toHaveBeenCalledTimes(1);
  vi.stubGlobal("scrollY", 900);
  dispatchEvent(new Event("scroll")); // the browser sent this one itself
  frame(); expect(heard).toHaveBeenCalledTimes(2);
  stop(); removeEventListener("scroll", heard);
});
