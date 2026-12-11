import type { FilmSpec } from "./types";

/** Chapter 8, Maryland. Style: ink-wash watercolor (Lemo-Opuscar's "Watercolor Brush" family): a dusk skyline washed in on warm paper, with drifting autumn leaves. */
export const CH8_FILM: FilmSpec = {
  kicker: "Now", title: "Maryland", subtitle: "Software Design & Management · a job, a car, a whole new town",
  duration: 10,
  palette: { sky: ["#2a1a3e", "#c0577a", "#f6b779"], sun: "rgba(255,226,160,.9)", paper: "#fff3dc", ink: "#1b0f2e", text: "#fff6e6" },
  layers: [
    { seed: 11, base: 0.8, height: 0.3, color: "#6b3f6e", speed: 6, mist: "rgba(246,183,121,.35)" },
    { seed: 23, base: 0.88, height: 0.4, color: "#3a2150", speed: 14, windows: "#ffd98a", mist: "rgba(192,87,122,.3)" },
    { seed: 37, base: 1.02, height: 0.5, color: "#1b0f2e", speed: 28 },
  ],
  particles: { count: 26, colors: ["#d9653b", "#e8a13c", "#b5482f"] },
};
