import type { FilmSpec } from "./types";

/** Chapter 6. A cold night over a Baneshwor studio, snow ranges and a cool-lit desk: the yeti chapter. */
export const CH6_FILM: FilmSpec = {
  kicker: "2024", title: "The yeti", subtitle: "यती · DarkMatter, Baneshwor",
  duration: 10,
  palette: { sky: ["#0b1736", "#2c5a8a", "#8fd0e0"], sun: "rgba(225,245,255,.85)", paper: "#eef8ff", ink: "#08122a", text: "#effaff" },
  sunAt: [0.3, 0.3], sunR: 0.35, // a pale moon
  back: [{ kind: "peaks", base: 0.66, color: "#4a78a8", snow: "#ffffff", pts: [[0.08, 0.14], [0.26, 0.26], [0.45, 0.18], [0.64, 0.3], [0.84, 0.2]] }],
  layers: [
    { seed: 61, base: 0.82, height: 0.25, color: "#1f4268", speed: 5, windows: "#9fe8ff", mist: "rgba(143,208,224,.3)" },
    { seed: 63, base: 0.94, height: 0.35, color: "#12284a", speed: 12, windows: "#c8f4ff" },
    { seed: 67, base: 1.04, height: 0.4, color: "#08122a", speed: 24, shape: "roofs" },
  ],
  fly: [{ kind: "desk", x: 0.72, y: 0.8, s: 0.038, v: 0, color: "#040a18", alt: "rgba(150,230,255,.6)" }],
  particles: { count: 34, colors: ["#eaf6ff", "#cfe9ff"] }, // snow
};
