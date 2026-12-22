import { motionOff } from "../../shared/still";
import { useEffect, useRef } from "react";
import { buildRoad, drawRoad } from "./film/road";

const offscreen = (w: number, h: number) => Object.assign(document.createElement("canvas"), { width: w, height: h });

/** Animated "Road of lives" canvas behind the start screen. Works on every device: DPR capped (1 on touch), ~30 fps on touch,
 *  paused while the tab is hidden, cancelled on unmount, one still frame when the visitor has switched motion off. */
export function RoadBackdrop() {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = cv.current!, ctx = c.getContext("2d");
    if (!ctx) return;
    const touch = matchMedia("(pointer: coarse)").matches, reduce = motionOff();
    const dpr = Math.min(devicePixelRatio || 1, touch ? 1 : 1.5), gap = touch ? 1000 / 30 - 2 : 0;
    let road = buildRoad(1, 1, offscreen), raf = 0, t0 = -1, last = 0, still = 0;
    const size = () => {
      const w = (c.width = Math.max(1, Math.round(c.clientWidth * dpr))), h = (c.height = Math.max(1, Math.round(c.clientHeight * dpr)));
      road = buildRoad(w, h, offscreen); if (reduce) drawRoad(ctx, road, still);
    };
    const frame = (ts: number) => {
      raf = requestAnimationFrame(frame);
      if (t0 < 0) t0 = ts; if (ts - last < gap) return; last = ts;
      drawRoad(ctx, road, (ts - t0) / 1000);
    };
    const go = () => { if (!reduce && !raf && !document.hidden) { t0 = -1; raf = requestAnimationFrame(frame); } };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const vis = () => (document.hidden ? stop() : go());
    size(); go();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(size); ro?.observe(c);
    document.addEventListener("visibilitychange", vis);
    return () => { stop(); ro?.disconnect(); document.removeEventListener("visibilitychange", vis); };
  }, []);
  return <canvas ref={cv} className="road-backdrop" aria-hidden="true" />;
}
