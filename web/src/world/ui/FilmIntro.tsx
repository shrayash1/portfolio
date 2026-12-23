import { useEffect, useMemo, useRef } from "react";
import { buildFilm, drawFilm } from "./film/draw";
import { closingSpec } from "./film/closing";
import type { FilmSpec } from "./film/types";

const offscreen = (w: number, h: number) => Object.assign(document.createElement("canvas"), { width: w, height: h });

/** A short code-made film title sequence (capable devices only; lazy-loaded). Esc, a tap or Skip ends it (unless `locked`); onDone fires once, onSeen when it ran to its end. */
export default function FilmIntro({ spec: base, closing, locked, onSeen, onDone }: { spec: FilmSpec; closing?: number; locked?: boolean; onSeen?: () => void; onDone: () => void }) { // closing = chapter number: the chapter-end version of the same scene
  const spec = useMemo(() => (closing ? closingSpec(base, closing) : base), [base, closing]);
  const cv = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone); done.current = onDone;
  useEffect(() => {
    const c = cv.current!, ctx = c.getContext("2d");
    if (!ctx) { done.current(); return; }
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    let film: ReturnType<typeof buildFilm>, at = "";
    const fit = () => { const now = `${innerWidth}x${innerHeight}`; if (now === at) return; at = now; film = buildFilm(spec, (c.width = Math.round(innerWidth * dpr)), (c.height = Math.round(innerHeight * dpr)), offscreen); }; // (the window goes full screen as the film starts)
    fit();
    let raf = 0, over = false;
    const end = () => { if (over) return; over = true; cancelAnimationFrame(raf); done.current(); };
    const t0 = performance.now();
    const tick = () => { const t = (performance.now() - t0) / 1000; fit(); drawFilm(ctx, film, t); if (t >= spec.duration) { onSeen?.(); end(); } else raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !locked) end(); };
    addEventListener("keydown", k);
    return () => { over = true; cancelAnimationFrame(raf); removeEventListener("keydown", k); };
  }, [spec]); // eslint-disable-line react-hooks/exhaustive-deps -- one film, one run
  return (
    <div className={closing ? "film outro" : "film"} role="dialog" aria-label={`${spec.title} ${closing ? "outro" : "intro"}`} onPointerDown={() => { if (!locked) done.current(); }}>
      <canvas ref={cv} />
      {!locked && <><button type="button" className="btn skiptrip" onPointerDown={(e) => e.stopPropagation()} onClick={() => done.current()}>{closing ? "Skip" : "Skip intro"}</button>
      <span className="skiphint">Esc or tap to skip</span></>}
    </div>
  );
}
