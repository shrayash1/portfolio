/** Data for one chapter's film-style intro. Everything is drawn in code (canvas 2D); no media files. */
export interface FilmLayer { seed: number; base: number; height: number; color: string; speed: number; windows?: string; mist?: string } // base/height: fractions of the screen height; speed: px of drift per second at 1080p
export interface FilmSpec {
  kicker: string; title: string; subtitle: string;
  duration: number; // seconds
  palette: { sky: [string, string, string]; sun: string; paper: string; ink: string; text: string };
  layers: FilmLayer[]; // far to near
  particles: { count: number; colors: string[] };
}
export type Canvas2 = { width: number; height: number; getContext(k: "2d"): CanvasRenderingContext2D | null };
export type MakeCanvas = (w: number, h: number) => Canvas2;
