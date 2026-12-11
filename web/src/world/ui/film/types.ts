/** Data for one chapter's film-style intro. Everything is drawn in code (canvas 2D); no media files. */
export interface FilmLayer { seed: number; base: number; height: number; color: string; speed: number; windows?: string; mist?: string; shape?: "blocks" | "roofs" | "trees" } // base/height: fractions of the screen height; speed: px of drift per second at 1080p
export type FilmBack =
  | { kind: "peaks"; pts: [number, number][]; base: number; color: string; snow?: string } // pts: [x, height] as fractions of w / h
  | { kind: "water"; top: number; colors: [string, string] }
  | { kind: "stupa"; x: number; base: number; size: number; color: string; gold: string }
  | { kind: "flags"; x0: number; y0: number; x1: number; y1: number; sag: number };
export interface FilmFly { kind: "bird" | "kite" | "boat" | "jet" | "desk"; x: number; y: number; s: number; v: number; n?: number; color: string; alt?: string } // x,y: fractions; s: fraction of h; v: px/s drift
export interface FilmSpec {
  kicker: string; title: string; subtitle: string;
  duration: number; // seconds
  palette: { sky: [string, string, string]; sun: string; paper: string; ink: string; text: string };
  sunAt?: [number, number]; sunR?: number; // fractions of w/h and of h; default low-right sun
  back?: FilmBack[]; // painted once behind the skyline layers (mountains, lake, stupa, flags)
  fly?: FilmFly[]; // cheap animated silhouettes drawn per frame
  layers: FilmLayer[]; // far to near
  particles: { count: number; colors: string[] };
}
export type Canvas2 = { width: number; height: number; getContext(k: "2d"): CanvasRenderingContext2D | null };
export type MakeCanvas = (w: number, h: number) => Canvas2;
