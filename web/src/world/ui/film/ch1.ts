import type { FilmSpec } from "./types";

/** Chapter 1. Morning over Kathmandu brick rooftops, dusty street, kites and pigeons, the Himalaya far off. */
export const CH1_FILM: FilmSpec = {
  kicker: "Childhood", title: "School days", subtitle: "बाल्यकाल · Gyaneshwor, Kathmandu",
  duration: 10,
  palette: { sky: ["#7fa6cf", "#f3c996", "#ffe9bd"], sun: "rgba(255,240,190,.95)", paper: "#fff3dc", ink: "#2a1a14", text: "#fff8ea" },
  sunAt: [0.28, 0.46], sunR: 0.5,
  back: [{ kind: "peaks", base: 0.6, color: "#a9bcd6", snow: "#ffffff", pts: [[0.05, 0.1], [0.22, 0.18], [0.38, 0.12], [0.55, 0.22], [0.72, 0.14], [0.9, 0.2]] }], // the Himalaya line, far away
  layers: [
    { seed: 3, base: 0.76, height: 0.14, color: "#b9744f", speed: 5, shape: "roofs", mist: "rgba(255,233,189,.4)" },
    { seed: 5, base: 0.88, height: 0.24, color: "#8a4a36", speed: 12, shape: "roofs", windows: "#f7d58f", mist: "rgba(243,201,150,.3)" },
    { seed: 9, base: 1.03, height: 0.4, color: "#3d2a22", speed: 24 },
  ],
  fly: [{ kind: "kite", x: 0.1, y: 0.22, s: 0.028, v: 18, n: 3, color: "#d9453b" }, { kind: "bird", x: 0.5, y: 0.34, s: 0.016, v: 30, n: 5, color: "#4a3a34" }],
  particles: { count: 24, colors: ["#fff1d0", "#f2d9a8", "#e8c58a"] }, // street dust
};
