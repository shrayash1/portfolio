import type { FilmSpec } from "./types";

/** Chapter 2. Campus buildings and trees by a lake under a Machhapuchhre-like peak, with a boat for the trip. */
export const CH2_FILM: FilmSpec = {
  kicker: "2017–2022", title: "Engineer in training", subtitle: "शिक्षा · NCIT, Lalitpur · and a trip to Pokhara",
  duration: 10,
  palette: { sky: ["#3f78a6", "#9cd0c8", "#eaf6e4"], sun: "rgba(255,255,220,.8)", paper: "#f6fbef", ink: "#0f2a2e", text: "#f4fff6" },
  sunAt: [0.3, 0.4], sunR: 0.45,
  back: [
    { kind: "peaks", base: 0.64, color: "#6f93b5", snow: "#ffffff", pts: [[0.1, 0.08], [0.3, 0.15], [0.5, 0.2], [0.58, 0.36], [0.6, 0.31], [0.63, 0.37], [0.72, 0.18], [0.9, 0.12]] }, // a fishtail-like twin summit
    { kind: "water", top: 0.64, colors: ["#6fb8b8", "#2c7f86"] },
  ],
  layers: [
    { seed: 13, base: 0.8, height: 0.15, color: "#5f8a78", speed: 5, mist: "rgba(234,246,228,.4)" }, // campus blocks across the lake
    { seed: 17, base: 0.97, height: 0.3, color: "#2f5a45", speed: 12, shape: "trees" },
    { seed: 19, base: 1.05, height: 0.4, color: "#173c30", speed: 22, shape: "trees" },
  ],
  fly: [{ kind: "boat", x: 0.3, y: 0.7, s: 0.03, v: 8, color: "#16343a" }, { kind: "bird", x: 0.6, y: 0.2, s: 0.014, v: 24, n: 4, color: "#1f4a4a" }],
  particles: { count: 22, colors: ["#f4b6c2", "#ffffff", "#e8d27a"] },
};
