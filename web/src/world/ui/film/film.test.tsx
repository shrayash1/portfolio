// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { buildFilm, drawFilm } from "./draw";
import { CH8_FILM } from "./ch8";
import { CH1_FILM } from "./ch1"; import { CH2_FILM } from "./ch2"; import { CH3_FILM } from "./ch3"; import { CH4_FILM } from "./ch4"; import { CH5_FILM } from "./ch5"; import { CH6_FILM } from "./ch6"; import { CH7_FILM } from "./ch7";
import { wantsFilm, FILMS, loadFilmPref, saveFilmPref } from "./gate";
import FilmIntro from "../FilmIntro";
import { closingSpec } from "./closing";

const mockCtx = () => { const calls: string[] = []; const ctx: unknown = new Proxy({}, { get: (_, k: string) => (k === "createLinearGradient" || k === "createRadialGradient" ? () => ({ addColorStop() {} }) : (...a: unknown[]) => { void a; calls.push(k); }), set: () => true }); return { ctx: ctx as CanvasRenderingContext2D, calls }; };

it("gate: lite or touch devices never get a film; capable ones do, only where one exists and the setting is on", () => {
  expect(wantsFilm(8, true, false)).toBe(false); // lite / touch
  expect(wantsFilm(8, true, true)).toBe(true);
  expect(wantsFilm(8, false, true)).toBe(false);
  expect(wantsFilm(3, true, true)).toBe(true);
  expect(wantsFilm(9, true, true)).toBe(false);
  expect(Object.keys(FILMS)).toEqual(["1", "2", "3", "4", "5", "6", "7", "8"]);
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

it("every chapter 1-8 has a film with title text that draws headless", async () => {
  const all = [CH1_FILM, CH2_FILM, CH3_FILM, CH4_FILM, CH5_FILM, CH6_FILM, CH7_FILM, CH8_FILM];
  expect(await Promise.all(Object.values(FILMS).map((f) => f()))).toEqual(all);
  for (const spec of all) {
    expect(spec.title.length).toBeGreaterThan(0); expect(spec.duration).toBeGreaterThanOrEqual(8); expect(spec.duration).toBeLessThanOrEqual(12);
    const film = buildFilm(spec, 320, 180, (w, h) => ({ width: w, height: h, getContext: () => mockCtx().ctx }));
    const { ctx, calls } = mockCtx();
    for (const t of [0, 2, 5, spec.duration]) drawFilm(ctx, film, t);
    expect(calls.filter((c) => c === "fillText").length).toBe(3 * 4); // kicker, title, subtitle per frame
  }
  expect(new Set(all.map((s) => s.palette.sky[2])).size).toBe(all.length); // each chapter has its own palette
});

it("closing film: every chapter with an end flow (1-7; Ch.8 is a sandbox with none) gets a dusk version that draws and says Chapter N complete; skip hands over", async () => {
  const all = [CH1_FILM, CH2_FILM, CH3_FILM, CH4_FILM, CH5_FILM, CH6_FILM, CH7_FILM];
  all.forEach((spec, i) => {
    const c = closingSpec(spec, i + 1);
    expect(c.kicker).toBe(`Chapter ${i + 1} complete`); expect(c.title).toBe(spec.title); expect(c.duration).toBeLessThanOrEqual(8); expect(c.sunAt![1]).toBeGreaterThan(spec.sunAt?.[1] ?? 0.5);
    const film = buildFilm(c, 320, 180, (w, h) => ({ width: w, height: h, getContext: () => mockCtx().ctx }));
    const { ctx, calls } = mockCtx(); for (const t of [0, 3, 5, c.duration]) drawFilm(ctx, film, t);
    expect(calls).toContain("fillText");
  });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  HTMLCanvasElement.prototype.getContext = (() => mockCtx().ctx) as never;
  const done = vi.fn(); const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
  await act(async () => { root.render(<FilmIntro spec={CH1_FILM} closing={1} onDone={done} />); });
  expect(host.querySelector(".film.outro")).not.toBeNull();
  await act(async () => { dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); }); expect(done).toHaveBeenCalledTimes(1);
  await act(async () => { root.unmount(); });
});
