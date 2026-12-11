import type { FilmSpec } from "./types";

const mix = (a: string, b: string, k: number) => { const f = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)); const x = f(a), y = f(b); return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, "0")).join(""); };

/** The chapter's own intro scene at the end of its day: sky pulled toward dusk, the sun low and warm, titled "Chapter N complete". Reuses the intro data, so no per-chapter files. */
export function closingSpec(s: FilmSpec, chapter: number): FilmSpec {
  const [sx, sy] = s.sunAt ?? [0.68, 0.5];
  return {
    ...s, kicker: `Chapter ${chapter} complete`, duration: 7,
    palette: { ...s.palette, sky: [mix(s.palette.sky[0], "#2b1d4a", 0.55), mix(s.palette.sky[1], "#e0705a", 0.45), mix(s.palette.sky[2], "#ffb36b", 0.5)], sun: "rgba(255,170,100,.95)" },
    sunAt: [sx, Math.min(0.78, sy + 0.2)], sunR: (s.sunR ?? 0.55) * 1.1,
  };
}
