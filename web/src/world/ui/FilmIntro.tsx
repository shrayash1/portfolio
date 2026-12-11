import { useEffect, useRef } from "react";
import { buildFilm, drawFilm } from "./film/draw";
import type { FilmSpec } from "./film/types";

const offscreen = (w: number, h: number) => Object.assign(document.createElement("canvas"), { width: w, height: h });

/** A short code-made film title sequence (capable devices only; lazy-loaded). Esc, a tap or Skip ends it; onDone fires once. */
export default function FilmIntro({ spec, onDone }: { spec: FilmSpec; onDone: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone); done.current = onDone;
  useEffect(() => {
    const c = cv.current!, ctx = c.getContext("2d");
    if (!ctx) { done.current(); return; }
    const dpr = Math.min(devicePixelRatio || 1, 1.5), w = (c.width = Math.round(innerWidth * dpr)), h = (c.height = Math.round(innerHeight * dpr));
    const film = buildFilm(spec, w, h, offscreen);
    let raf = 0, over = false;
    const end = () => { if (over) return; over = true; cancelAnimationFrame(raf); done.current(); };
    const t0 = performance.now();
    const tick = () => { const t = (performance.now() - t0) / 1000; drawFilm(ctx, film, t); if (t >= spec.duration) end(); else raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") end(); };
    addEventListener("keydown", k);
    return () => { over = true; cancelAnimationFrame(raf); removeEventListener("keydown", k); };
  }, [spec]);
  return (
    <div className="film" role="dialog" aria-label={`${spec.title} intro`} onPointerDown={() => done.current()}>
      <canvas ref={cv} />
      <button type="button" className="btn skiptrip" onPointerDown={(e) => e.stopPropagation()} onClick={() => done.current()}>Skip intro</button>
      <span className="skiphint">Esc or tap to skip</span>
    </div>
  );
}
