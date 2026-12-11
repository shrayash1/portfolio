import type { Canvas2, FilmBack, FilmFly, FilmSpec, MakeCanvas } from "./types";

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
  const [sx, sy] = spec.sunAt ?? [0.68, 0.5], sr = spec.sunR ?? 0.55;
  const sun = g.createRadialGradient(w * sx, h * sy, 0, w * sx, h * sy, h * sr); // a low warm sun, wash-style soft
  sun.addColorStop(0, p.sun); sun.addColorStop(1, "rgba(255,200,120,0)");
  g.fillStyle = sun; g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.06; // paper fibres
  for (let i = 0; i < 900; i++) { g.fillStyle = r() > 0.5 ? p.paper : p.ink; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 14); }
  g.globalAlpha = 1;
  for (const b of spec.back ?? []) paintBack(g, b, w, h, r);
  const layers = spec.layers.map((L) => {
    const lr = rng(L.seed), cw = Math.ceil(w * 1.5), c = make(cw, h), x = need(c), base = h * L.base;
    let px = 0;
    while (px < cw) { // ink-wash blocks: a soft translucent copy first (the bleed), then the body
      const bw = 30 + lr() * 70, bh = h * L.height * (0.35 + lr() * 0.65);
      x.globalAlpha = 0.35; x.fillStyle = L.color; x.fillRect(px - 3, base - bh - 5 - lr() * 6, bw + 6, bh + 8);
      x.globalAlpha = 0.92; x.fillRect(px, base - bh, bw, bh + h);
      if (L.shape === "roofs") { x.beginPath(); x.moveTo(px - 4, base - bh); x.lineTo(px + bw / 2, base - bh - 8 - bw * 0.22); x.lineTo(px + bw + 4, base - bh); x.fill(); }
      else if (L.shape === "trees") { x.beginPath(); x.ellipse(px + bw / 2, base - bh, bw * 0.62, Math.max(14, bh * 0.38), 0, 0, 6.2832); x.fill(); }
      if (L.windows) { x.globalAlpha = 0.5; x.fillStyle = L.windows; for (let wy = base - bh + 10; wy < base - 8; wy += 16) for (let wx = px + 6; wx < px + bw - 8; wx += 12) if (lr() > 0.72) x.fillRect(wx, wy, 4, 6); x.fillStyle = L.color; }
      px += bw * (0.8 + lr() * 0.3);
    }
    x.globalAlpha = 1;
    return { c, speed: L.speed, mist: L.mist, base };
  });
  const parts = Array.from({ length: spec.particles.count }, () => ({ x: r() * w, y: r() * h, s: 3 + r() * 5, v: 20 + r() * 40, ph: r() * 6.28, c: spec.particles.colors[Math.floor(r() * spec.particles.colors.length)] }));
  return { spec, w, h, sky, layers, parts };
}

/** Reusable static painters for scene pieces (called once per film, into the sky canvas). */
function paintBack(g: CanvasRenderingContext2D, b: FilmBack, w: number, h: number, r: () => number) {
  g.save();
  if (b.kind === "peaks") {
    const base = b.base * h, top = Math.min(...b.pts.map((p) => base - p[1] * h));
    g.beginPath(); g.moveTo(0, base);
    let lx = 0, ly = base;
    for (const [px, ph] of b.pts) { const x = px * w, y = base - ph * h; g.lineTo((lx + x) / 2 + (r() - 0.5) * 20, (ly + y) / 2 + (r() - 0.5) * h * 0.02); g.lineTo(x, y); lx = x; ly = y; }
    g.lineTo(w, base); g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.globalAlpha = 0.95; g.fillStyle = b.color; g.fill();
    if (b.snow) { g.clip(); const s = g.createLinearGradient(0, top, 0, top + h * 0.16); s.addColorStop(0, b.snow); s.addColorStop(1, "rgba(255,255,255,0)"); g.globalAlpha = 0.9; g.fillStyle = s; g.fillRect(0, top, w, h * 0.2); }
  } else if (b.kind === "water") {
    const y = b.top * h, s = g.createLinearGradient(0, y, 0, h); s.addColorStop(0, b.colors[0]); s.addColorStop(1, b.colors[1]); g.fillStyle = s; g.fillRect(0, y, w, h - y);
    g.globalAlpha = 0.25; g.strokeStyle = "#ffffff"; g.lineWidth = 1.5;
    for (let i = 0; i < 40; i++) { const x = r() * w, yy = y + 8 + r() * (h - y) * 0.6; g.beginPath(); g.moveTo(x, yy); g.lineTo(x + 20 + r() * 50, yy); g.stroke(); }
  } else if (b.kind === "stupa") {
    const x = b.x * w, y = b.base * h, s = b.size * h; g.fillStyle = b.color; g.globalAlpha = 0.95;
    g.fillRect(x - s * 0.5, y - s * 0.12, s, s * 0.12 + 4); g.fillRect(x - s * 0.4, y - s * 0.22, s * 0.8, s * 0.1);
    g.beginPath(); g.ellipse(x, y - s * 0.22, s * 0.38, s * 0.34, 0, Math.PI, 0); g.fill(); // dome
    g.fillRect(x - s * 0.12, y - s * 0.6, s * 0.24, s * 0.16); // harmika
    g.fillStyle = b.gold; g.beginPath(); g.moveTo(x - s * 0.1, y - s * 0.6); g.lineTo(x, y - s * 1.05); g.lineTo(x + s * 0.1, y - s * 0.6); g.fill();
    for (let i = 0; i < 6; i++) g.fillRect(x - s * (0.1 - i * 0.012), y - s * (0.64 + i * 0.07), s * (0.2 - i * 0.024), 2);
  } else {
    const cols = ["#3d6fd1", "#f5f5f0", "#d94a3d", "#3f9a5a", "#f2c230"];
    for (let i = 0; i < 24; i++) {
      const k = i / 23, x = (b.x0 + (b.x1 - b.x0) * k) * w, y = (b.y0 + (b.y1 - b.y0) * k + Math.sin(k * Math.PI) * b.sag) * h;
      g.globalAlpha = 0.9; g.fillStyle = cols[i % 5]; g.fillRect(x - 6, y, 11, 14);
    }
    g.globalAlpha = 0.6; g.strokeStyle = "#3a2a20"; g.lineWidth = 1.2; g.beginPath();
    for (let i = 0; i <= 24; i++) { const k = i / 24, x = (b.x0 + (b.x1 - b.x0) * k) * w, y = (b.y0 + (b.y1 - b.y0) * k + Math.sin(k * Math.PI) * b.sag) * h; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke();
  }
  g.restore();
}

/** Animated silhouettes (birds, kites, a boat, a jet, a lit desk): a handful of paths per frame. */
function drawFly(ctx: CanvasRenderingContext2D, F: FilmFly, w: number, h: number, t: number, D: number) {
  const s = F.s * h, n = F.n ?? 1, sc = h / 1080;
  ctx.save(); ctx.fillStyle = F.color; ctx.strokeStyle = F.color;
  for (let i = 0; i < n; i++) {
    const wrap = w + 200, x = ((F.x * w + i * 137 + F.v * sc * t) % wrap + wrap) % wrap - 100, y = F.y * h + i * s * 1.3 + Math.sin(t * 1.1 + i * 2) * s * 0.4;
    if (F.kind === "bird") { const f = Math.sin(t * 7 + i) * s * 0.35; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - s, y - f); ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.3, x, y); ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.3, x + s, y - f); ctx.stroke(); }
    else if (F.kind === "kite") { ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.6, y); ctx.lineTo(x, y + s * 1.2); ctx.lineTo(x - s * 0.6, y); ctx.closePath(); ctx.globalAlpha = 0.9; ctx.fill(); ctx.globalAlpha = 0.5; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y + s * 1.2); ctx.quadraticCurveTo(x - s * 0.6, y + s * 2.4, x - s * 0.2, y + s * 3.4); ctx.stroke(); }
    else if (F.kind === "boat") { const by = F.y * h + Math.sin(t * 1.6) * 3; ctx.beginPath(); ctx.moveTo(x - s, by); ctx.lineTo(x + s, by); ctx.lineTo(x + s * 0.6, by + s * 0.35); ctx.lineTo(x - s * 0.7, by + s * 0.35); ctx.closePath(); ctx.fill(); ctx.fillRect(x - 1, by - s * 1.3, 2.5, s * 1.3); ctx.beginPath(); ctx.moveTo(x + 3, by - s * 1.2); ctx.lineTo(x + s * 0.9, by - s * 0.1); ctx.lineTo(x + 3, by - s * 0.1); ctx.fill(); break; }
    else if (F.kind === "jet") { const p = Math.min(1, t / D), jx = (-0.12 + 1.24 * p) * w, jy = (F.y - 0.3 * p) * h, a = -0.24; ctx.translate(jx, jy); ctx.rotate(a);
      const tr = ctx.createLinearGradient(-s * 9, 0, 0, 0); tr.addColorStop(0, "rgba(255,255,255,0)"); tr.addColorStop(1, F.alt ?? "rgba(255,255,255,.5)"); ctx.fillStyle = tr; ctx.fillRect(-s * 9, -2, s * 9, 4); ctx.fillStyle = F.color; // contrail, then a generic airliner outline
      ctx.beginPath(); ctx.ellipse(0, 0, s * 1.6, s * 0.16, 0, 0, 6.2832); ctx.fill(); ctx.beginPath(); ctx.moveTo(-s * 0.2, 0); ctx.lineTo(-s * 0.9, s * 0.9); ctx.lineTo(-s * 0.55, s * 0.9); ctx.lineTo(s * 0.35, 0); ctx.fill(); ctx.beginPath(); ctx.moveTo(-s * 1.3, 0); ctx.lineTo(-s * 1.65, -s * 0.5); ctx.lineTo(-s * 1.4, -s * 0.5); ctx.lineTo(-s * 0.8, 0); ctx.fill(); break; }
    else { const x0 = F.x * w, y0 = F.y * h, pulse = 0.85 + Math.sin(t * 2.2) * 0.1; const g = ctx.createRadialGradient(x0, y0, 0, x0, y0, s * 3); g.addColorStop(0, F.alt ?? "rgba(255,220,150,.7)"); g.addColorStop(1, "rgba(255,200,120,0)"); ctx.globalAlpha = pulse; ctx.fillStyle = g; ctx.fillRect(x0 - s * 3, y0 - s * 3, s * 6, s * 6); ctx.globalAlpha = 1; ctx.fillStyle = F.color; ctx.fillRect(x0 - s * 0.8, y0 - s * 0.5, s * 1.6, s * 1); ctx.fillRect(x0 - s * 0.08, y0 + s * 0.5, s * 0.16, s * 0.4); ctx.fillRect(x0 - s * 1.6, y0 + s * 0.9, s * 3.2, s * 0.15); break; }
  }
  ctx.restore();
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
  for (const F of spec.fly ?? []) drawFly(ctx, F, w, h, t, D);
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
  ctx.globalAlpha = a; let tu = u * 2.2; ctx.font = `600 ${tu}px Teko, "Arial Narrow", sans-serif`;
  const tw = ctx.measureText?.(spec.title.toUpperCase())?.width; if (tw && tw > w * 0.9) { tu *= (w * 0.9) / tw; ctx.font = `600 ${tu}px Teko, "Arial Narrow", sans-serif`; } // long titles shrink to fit narrow screens
 ctx.fillText(spec.title.toUpperCase(), w / 2, h * 0.27 + u * 1.9 - (1 - a) * 14);
  ctx.globalAlpha = span(t, 3.4, 4.6) * (1 - span(t, D - 2, D - 0.8)) * 0.85; ctx.font = `500 ${u * 0.38}px Inter, system-ui, sans-serif`; ctx.fillText(spec.subtitle, w / 2, h * 0.27 + u * 2.9);
  ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  const fade = Math.max(1 - span(t, 0, 1), span(t, D - 1, D)); // from and to the dark
  if (fade > 0) { ctx.fillStyle = `rgba(14,8,24,${fade})`; ctx.fillRect(0, 0, w, h); }
}
