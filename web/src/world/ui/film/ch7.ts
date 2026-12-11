import type { FilmSpec } from "./types";

/** Chapter 7. Airport dusk: terminal silhouettes and a jet crossing the sunset (the take-off chapter). */
export const CH7_FILM: FilmSpec = {
  kicker: "2024", title: "Take-off", subtitle: "बिदाइ · Kathmandu → USA",
  duration: 10,
  palette: { sky: ["#2b1b4a", "#e0605a", "#ffc46a"], sun: "rgba(255,230,160,.95)", paper: "#fff0d8", ink: "#1a0f30", text: "#fff6e6" },
  sunAt: [0.62, 0.55], sunR: 0.6,
  layers: [
    { seed: 71, base: 0.8, height: 0.16, color: "#7a3a62", speed: 3, mist: "rgba(255,196,106,.4)" },
    { seed: 73, base: 0.93, height: 0.14, color: "#3a1f4a", speed: 8, windows: "#ffd98a", mist: "rgba(224,96,90,.3)" }, // terminal blocks
    { seed: 79, base: 1.04, height: 0.2, color: "#170c28", speed: 14 },
  ],
  fly: [{ kind: "jet", x: 0, y: 0.7, s: 0.04, v: 0, color: "#1a0f30", alt: "rgba(255,230,200,.55)" }], // crosses the sunset over the film
  particles: { count: 18, colors: ["#ffd9a0", "#ffe9c8"] },
};
