/** Pure helpers for the chapter-select shelf (eased wheel / drag / edge-drift scrolling + parallax). */
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const smoothstep = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export const EASE_RATE = 9.75; // 1 - exp(-9.75/60) ~= 0.15 per frame at 60 fps
export const DRAG_PX = 5;      // a drag that moved more than this is not a click
export const EDGE_ZONE = 0.12; // left/right 12% of the shelf drift-scroll
export const EDGE_SPEED = 520; // px/s at the very edge

/** Frame-rate independent exponential ease; snaps and reports done when within 0.5 px. */
export function stepToward(cur: number, target: number, dt: number, rate = EASE_RATE): number {
  if (Math.abs(target - cur) < 0.5) return target;
  return cur + (target - cur) * (1 - Math.exp(-rate * dt));
}

/** New scroll target after a wheel event: the dominant axis wins, line-mode deltas are scaled, result clamped. */
export function wheelTarget(target: number, dx: number, dy: number, deltaMode: number, max: number): number {
  const d = Math.abs(dx) > Math.abs(dy) ? dx : dy;
  return clamp(target + d * (deltaMode === 1 ? 16 : deltaMode === 2 ? 400 : 1), 0, max);
}

export const isClick = (movedPx: number) => movedPx <= DRAG_PX;

/** Drift velocity (px/s, signed) for a pointer at x within [0, width]; 0 outside the edge zones. */
export function edgeVelocity(x: number, width: number): number {
  if (width <= 0) return 0;
  const t = x / width, z = EDGE_ZONE;
  if (t < z) return -EDGE_SPEED * smoothstep((z - t) / z);
  if (t > 1 - z) return EDGE_SPEED * smoothstep((t - (1 - z)) / z);
  return 0;
}

/** The scroll position (from `stops`) closest to `pos`. */
export function nearestStop(pos: number, stops: number[]): number {
  let best = pos, bd = Infinity;
  for (const s of stops) { const d = Math.abs(s - pos); if (d < bd) { bd = d; best = s; } }
  return best;
}

/** Per-card parallax from d = (card centre - shelf centre) / card pitch, and mouse x in [-1, 1]. */
export function cardLook(d: number, mx: number) {
  const a = Math.min(Math.abs(d), 2), k = smoothstep(a / 2);
  return {
    x: -d * 10 - mx * 8 * (1 - k * 0.5),
    s: 1.12 - k * 0.28,
    o: 1 - k * 0.36,
    ry: clamp(-d * 14, -28, 28) + mx * 4,
    b: a >= 0.5 && a <= 1.6 ? 1 : 0,
  };
}
