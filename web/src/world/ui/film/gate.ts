import { isCapable } from "../../engine/capable";
import type { FilmSpec } from "./types";

/** Chapters that have a film intro: loaded on demand, so phones/Lite never download the film code. */
export const FILMS: Record<number, () => Promise<FilmSpec>> = { 8: () => import("./ch8").then((m) => m.CH8_FILM) };

const KEY = "journey.film";
export const loadFilmPref = (): boolean => { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } };
export const saveFilmPref = (on: boolean) => { try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* private mode */ } };
/** Show a film only when the chapter has one, the player left it on, and the device is capable (pointer device, not Lite). */
export const wantsFilm = (chapterId: number, on: boolean, capable: boolean = isCapable()) => on && capable && chapterId in FILMS;
