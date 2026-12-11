// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { buildFilm, drawFilm } from "./draw";
import { CH8_FILM } from "./ch8";
import { wantsFilm, FILMS, loadFilmPref, saveFilmPref } from "./gate";
import FilmIntro from "../FilmIntro";

const mockCtx = () => { const calls: string[] = []; const ctx: unknown = new Proxy({}, { get: (_, k: string) => (k === "createLinearGradient" || k === "createRadialGradient" ? () => ({ addColorStop() {} }) : (...a: unknown[]) => { void a; calls.push(k); }), set: () => true }); return { ctx: ctx as CanvasRenderingContext2D, calls }; };

it("gate: lite or touch devices never get a film; capable ones do, only where one exists and the setting is on", () => {
  expect(wantsFilm(8, true, false)).toBe(false); // lite / touch
  expect(wantsFilm(8, true, true)).toBe(true);
  expect(wantsFilm(8, false, true)).toBe(false);
  expect(wantsFilm(3, true, true)).toBe(false);
  expect(Object.keys(FILMS)).toEqual(["8"]);
});

it("setting persists, default on", () => {
  const m = new Map<string, string>(); vi.stubGlobal("localStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) });
  expect(loadFilmPref()).toBe(true);
  saveFilmPref(false); expect(loadFilmPref()).toBe(false);
  saveFilmPref(true); expect(loadFilmPref()).toBe(true);
});

it("draws headless with a mocked 2D context at start, middle and end", () => {
  const made: unknown[] = [];
  const film = buildFilm(CH8_FILM, 320, 180, (w, h) => { const { ctx } = mockCtx(); const c = { width: w, height: h, getContext: () => ctx }; made.push(c); return c; });
  expect(film.layers).toHaveLength(3);
  const { ctx, calls } = mockCtx();
  for (const t of [0, 5, 10]) drawFilm(ctx, film, t);
  expect(calls.filter((c) => c === "drawImage").length).toBe(3 * 4);
  expect(calls).toContain("fillText");
});

it("skip works: Esc, tap and the button each call onDone", async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const ctx = mockCtx().ctx; HTMLCanvasElement.prototype.getContext = (() => ctx) as never;
  const done = vi.fn(); const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
  await act(async () => { root.render(<FilmIntro spec={CH8_FILM} onDone={done} />); });
  await act(async () => { dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); }); expect(done).toHaveBeenCalledTimes(1);
  await act(async () => { host.querySelector("button")!.click(); }); expect(done).toHaveBeenCalledTimes(2);
  await act(async () => { host.querySelector(".film")!.dispatchEvent(new Event("pointerdown", { bubbles: true })); }); expect(done).toHaveBeenCalledTimes(3);
  await act(async () => { root.unmount(); });
});
