import type { Canvas2, FilmSpec, MakeCanvas } from "./types";

const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const ease = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const span = (t: number, a: number, b: number) => ease((t - a) / (b - a));

export interface Film { spec: FilmSpec; w: number; h: number; sky: Canvas2; layers: { c: Canvas2; speed: number; mist?: string; base: number }[]; parts: { x: number; y: number; s: number; v: number; ph: number; c: string }[] }

const need = (c: Canvas2) => c.getContext("2d")!;

/** Pre-renders every static layer once (sky + paper grain, each skyline wider than the screen for the pan). The per-frame cost is a few drawImage calls. */
export function buildFilm(spec: FilmSpec, w: number, h: number, make: MakeCanvas): Film {
  const p = spec.palette, r = rng(7);
  const sky = make(w, h), g = need(sky);
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, p.sky[0]); grad.addColorStop(0.55, p.sky[1]); grad.addColorStop(1, p.sky[2]);
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  const sun = g.createRadialGradient(w * 0.68, h * 0.5, 0, w * 0.68, h * 0.5, h * 0.55); // a low warm sun, wash-style soft
  sun.addColorStop(0, p.sun); sun.addColorStop(1, "rgba(255,200,120,0)");
  g.fillStyle = sun; g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.06; // paper fibres
  for (let i = 0; i < 900; i++) { g.fillStyle = r() > 0.5 ? p.paper : p.ink; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 14); }
  g.globalAlpha = 1;
  const layers = spec.layers.map((L) => {
    const lr = rng(L.seed), cw = Math.ceil(w * 1.5), c = make(cw, h), x = need(c), base = h * L.base;
    let px = 0;
    while (px < cw) { // ink-wash blocks: a soft translucent copy first (the bleed), then the body
      const bw = 30 + lr() * 70, bh = h * L.height * (0.35 + lr() * 0.65);
      x.globalAlpha = 0.35; x.fillStyle = L.color; x.fillRect(px - 3, base - bh - 5 - lr() * 6, bw + 6, bh + 8);
      x.globalAlpha = 0.92; x.fillRect(px, base - bh, bw, bh + h);
      if (L.windows) { x.globalAlpha = 0.5; x.fillStyle = L.windows; for (let wy = base - bh + 10; wy < base - 8; wy += 16) for (let wx = px + 6; wx < px + bw - 8; wx += 12) if (lr() > 0.72) x.fillRect(wx, wy, 4, 6); x.fillStyle = L.color; }
      px += bw * (0.8 + lr() * 0.3);
    }
    x.globalAlpha = 1;
    return { c, speed: L.speed, mist: L.mist, base };
  });
  const parts = Array.from({ length: spec.particles.count }, () => ({ x: r() * w, y: r() * h, s: 3 + r() * 5, v: 20 + r() * 40, ph: r() * 6.28, c: spec.particles.colors[Math.floor(r() * spec.particles.colors.length)] }));
  return { spec, w, h, sky, layers, parts };
}

/** One frame at time t (seconds): slow push-in, parallax drift, drifting leaves, title card, fade in/out. */
export function drawFilm(ctx: CanvasRenderingContext2D, f: Film, t: number) {
  const { w, h, spec } = f, p = spec.palette, D = spec.duration, k = Math.min(1, t / D);
  ctx.fillStyle = p.ink; ctx.fillRect(0, 0, w, h);
  ctx.save();
  const zoom = 1 + 0.07 * k; ctx.translate(w / 2, h / 2); ctx.scale(zoom, zoom); ctx.translate(-w / 2, -h / 2); // camera push-in
  ctx.drawImage(f.sky as unknown as CanvasImageSource, 0, 0);
  f.layers.forEach((L, i) => {
    const off = (L.speed * t * (h / 1080)) % (w * 0.5);
    ctx.drawImage(L.c as unknown as CanvasImageSource, -off - w * 0.1 * (i + 1) * 0.2, 0);
    if (L.mist) { const m = ctx.createLinearGradient(0, L.base - h * 0.12, 0, L.base + 4); m.addColorStop(0, "rgba(255,255,255,0)"); m.addColorStop(1, L.mist); ctx.fillStyle = m; ctx.fillRect(0, L.base - h * 0.12, w, h * 0.12 + 4); }
  });
  for (const q of f.parts) { // leaves
    const x = (q.x - q.v * t * 1.4 + w * 4) % (w + 40) - 20, y = (q.y + q.v * t * 0.6 + Math.sin(t * 1.3 + q.ph) * 18) % (h + 20);
    ctx.save(); ctx.translate(x, y); ctx.rotate(t * 0.8 + q.ph); ctx.fillStyle = q.c; ctx.globalAlpha = 0.75;
    ctx.beginPath(); ctx.ellipse(0, 0, q.s, q.s * 0.45, 0, 0, 6.2832); ctx.fill(); ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  const vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.4, w / 2, h / 2, h * 0.95); vig.addColorStop(0, "rgba(0,0,0,0)"); vig.addColorStop(1, "rgba(10,6,20,.6)");
  ctx.fillStyle = vig; ctx.fillRect(0, 0, w, h);
  const a = span(t, 1.8, 3.4) * (1 - span(t, D - 2, D - 0.8)), u = Math.max(18, Math.min(w, h * 1.6) / 14);
  ctx.textAlign = "center"; ctx.fillStyle = p.text; ctx.shadowColor = "rgba(20,8,30,.7)"; ctx.shadowBlur = 14;
  ctx.globalAlpha = a * 0.9; ctx.font = `600 ${u * 0.5}px Teko, "Arial Narrow", sans-serif`; ctx.fillText(spec.kicker.toUpperCase(), w / 2, h * 0.27 - (1 - a) * 10);
  ctx.globalAlpha = a; ctx.font = `600 ${u * 2.2}px Teko, "Arial Narrow", sans-serif`; ctx.fillText(spec.title.toUpperCase(), w / 2, h * 0.27 + u * 1.9 - (1 - a) * 14);
  ctx.globalAlpha = span(t, 3.4, 4.6) * (1 - span(t, D - 2, D - 0.8)) * 0.85; ctx.font = `500 ${u * 0.38}px Inter, system-ui, sans-serif`; ctx.fillText(spec.subtitle, w / 2, h * 0.27 + u * 2.9);
  ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  const fade = Math.max(1 - span(t, 0, 1), span(t, D - 1, D)); // from and to the dark
  if (fade > 0) { ctx.fillStyle = `rgba(14,8,24,${fade})`; ctx.fillRect(0, 0, w, h); }
}
