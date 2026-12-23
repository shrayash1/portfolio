import { isCapable } from "../../engine/capable";
import type { FilmSpec } from "./types";

/** Chapters that have a film intro: loaded on demand, so phones/Lite never download the film code. */
export const FILMS: Record<number, () => Promise<FilmSpec>> = {
  1: () => import("./ch1").then((m) => m.CH1_FILM), 2: () => import("./ch2").then((m) => m.CH2_FILM), 3: () => import("./ch3").then((m) => m.CH3_FILM), 4: () => import("./ch4").then((m) => m.CH4_FILM),
  5: () => import("./ch5").then((m) => m.CH5_FILM), 6: () => import("./ch6").then((m) => m.CH6_FILM), 7: () => import("./ch7").then((m) => m.CH7_FILM), 8: () => import("./ch8").then((m) => m.CH8_FILM),
};

const KEY = "journey.film";
export const loadFilmPref = (): boolean => { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } };
export const saveFilmPref = (on: boolean) => { try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* private mode */ } };
/** Show a film only when the chapter has one, the player left it on, and the device is capable (pointer device, not Lite). */
/** Chapters that open and end with their own directed scenes in the 3D world: the drawn films step aside there. */
export const IN_WORLD = new Set([1, 2, 3, 4, 5, 6, 7, 8]);
export const wantsFilm = (chapterId: number, on: boolean, capable: boolean = isCapable()) => on && capable && chapterId in FILMS;
