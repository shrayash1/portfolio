import type { FilmSpec } from "./types";

/** Chapter 4. Dense Kathmandu homes at dusk, a stupa spire and strings of prayer flags. */
export const CH4_FILM: FilmSpec = {
  kicker: "2023", title: "Team lead", subtitle: "नेतृत्व · ChimpVine, Gairidhara",
  duration: 10,
  palette: { sky: ["#16224a", "#6a4a8a", "#f4b860"], sun: "rgba(255,215,140,.9)", paper: "#fff0d8", ink: "#120e2a", text: "#fff6e2" },
  sunAt: [0.5, 0.58], sunR: 0.5,
  back: [
    { kind: "stupa", x: 0.5, base: 0.74, size: 0.3, color: "#6a4a7a", gold: "#f2c64a" },
    { kind: "flags", x0: 0.04, y0: 0.2, x1: 0.46, y1: 0.46, sag: 0.05 },
    { kind: "flags", x0: 0.96, y0: 0.18, x1: 0.54, y1: 0.46, sag: 0.05 },
  ],
  layers: [
    { seed: 41, base: 0.8, height: 0.2, color: "#7a4a6e", speed: 4, shape: "roofs", windows: "#ffd98a", mist: "rgba(244,184,96,.35)" },
    { seed: 43, base: 0.92, height: 0.3, color: "#4a2d5a", speed: 10, shape: "roofs", windows: "#ffcf7a" },
    { seed: 47, base: 1.04, height: 0.4, color: "#1c1230", speed: 22, windows: "#f4a860" },
  ],
  fly: [{ kind: "bird", x: 0.3, y: 0.3, s: 0.015, v: 26, n: 6, color: "#2a1c3a" }],
  particles: { count: 24, colors: ["#f4a62a", "#e86a2a", "#f7d070"] }, // marigold petals
};
