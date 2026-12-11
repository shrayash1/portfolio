import type { FilmSpec } from "./types";

/** Chapter 5. A quiet far-west Himalayan trek morning: snow ranges, pine slopes, drifting snow. */
export const CH5_FILM: FilmSpec = {
  kicker: "2023–2024", title: "The break", subtitle: "आत्मविश्वास · Api Base Camp, Darchula",
  duration: 10,
  palette: { sky: ["#22386a", "#7fa3c9", "#f7dcc0"], sun: "rgba(255,235,200,.9)", paper: "#f4f8ff", ink: "#0e1c2a", text: "#f6fbff" },
  sunAt: [0.8, 0.5], sunR: 0.45,
  back: [
    { kind: "peaks", base: 0.7, color: "#8aa6c8", snow: "#ffffff", pts: [[0.05, 0.22], [0.2, 0.34], [0.36, 0.26], [0.55, 0.42], [0.72, 0.3], [0.9, 0.38]] },
    { kind: "peaks", base: 0.74, color: "#4d6c92", snow: "#e8f2ff", pts: [[0.1, 0.12], [0.3, 0.2], [0.48, 0.14], [0.68, 0.22], [0.88, 0.12]] },
  ],
  layers: [
    { seed: 51, base: 0.9, height: 0.22, color: "#1f3a44", speed: 5, shape: "trees", mist: "rgba(247,220,192,.4)" },
    { seed: 53, base: 1.02, height: 0.4, color: "#10222c", speed: 14, shape: "trees" },
  ],
  fly: [{ kind: "bird", x: 0.4, y: 0.2, s: 0.02, v: 14, n: 2, color: "#1a2a3a" }],
  particles: { count: 30, colors: ["#ffffff", "#e8f2ff"] }, // snow
};
