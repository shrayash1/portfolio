import type { FilmSpec } from "./types";

/** Chapter 3. Kathmandu city street at evening, lit windows and a game-dev desk glow, neon-warm. */
export const CH3_FILM: FilmSpec = {
  kicker: "2022–2023", title: "First studio", subtitle: "पहिलो काम · Neo Digital, Maitidevi",
  duration: 10,
  palette: { sky: ["#150c2e", "#6a2f78", "#ff8f6a"], sun: "rgba(255,130,170,.7)", paper: "#f6e7ff", ink: "#10081f", text: "#fff0f6" },
  sunAt: [0.7, 0.62], sunR: 0.4,
  layers: [
    { seed: 31, base: 0.78, height: 0.3, color: "#4a2a62", speed: 5, windows: "#ffb86b", mist: "rgba(255,143,106,.3)" },
    { seed: 33, base: 0.9, height: 0.4, color: "#2a1646", speed: 12, windows: "#ffd98a" },
    { seed: 35, base: 1.03, height: 0.45, color: "#110828", speed: 24, windows: "#7ad9ff" },
  ],
  fly: [{ kind: "desk", x: 0.24, y: 0.76, s: 0.04, v: 0, color: "#07030f", alt: "rgba(255,190,110,.65)" }, { kind: "bird", x: 0.2, y: 0.26, s: 0.012, v: 22, n: 3, color: "#2a1646" }],
  particles: { count: 24, colors: ["#ff7ad9", "#7ad9ff", "#ffd27a"] }, // neon sparks
};
