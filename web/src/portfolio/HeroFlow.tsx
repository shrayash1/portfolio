import { useEffect, useRef } from "react";
import { MOTION, TOUCH } from "../shared/motion";

type P = { x: number; y: number; vx: number; vy: number; life: number; max: number; s: number; gold: boolean };

/** Hover the hero portrait: a black-and-white patch follows the pointer, flowing along its motion, with particles streaming off the edge. It fades back to colour behind the pointer. */
export function HeroFlow() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current, fig = cv?.parentElement;
    if (!cv || !fig || !MOTION.on || TOUCH) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    let W = 0, H = 0, dpr = 1, raf = 0, active = false, inside = false, alive = false;
    let px = 0, py = 0, tx = 0, ty = 0, vx = 0, vy = 0; // smoothed pointer, target, velocity (canvas px)
    const trail = document.createElement("canvas"), tctx = trail.getContext("2d")!;
    const gray = document.createElement("canvas");
    const parts: P[] = [];
    const img = new Image(); img.src = "img/me-portrait.webp";

    const build = () => {
      if (!img.complete || !img.naturalWidth) return;
      const r = fig.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 2);
      W = cv.width = Math.round(r.width * dpr); H = cv.height = Math.round(r.height * dpr);
      trail.width = Math.max(1, W >> 2); trail.height = Math.max(1, H >> 2);
      gray.width = W; gray.height = H;
      const g = gray.getContext("2d")!; g.drawImage(img, 0, 0, W, H);
      const d = g.getImageData(0, 0, W, H), a = d.data; // black and white, a touch of contrast
      for (let i = 0; i < a.length; i += 4) { const l = Math.min(255, (a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11 - 128) * 1.25 + 128 + 8); a[i] = a[i + 1] = a[i + 2] = l; }
      g.putImageData(d, 0, 0);
    };
    img.onload = build;
    const ro = new ResizeObserver(build); ro.observe(fig);

    const pos = (e: PointerEvent) => { const r = fig.getBoundingClientRect(); return [(e.clientX - r.left) * dpr, (e.clientY - r.top) * dpr] as const; };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const onEnter = (e: PointerEvent) => { [tx, ty] = pos(e); px = tx; py = ty; inside = true; kick(); };
    const onMove = (e: PointerEvent) => { [tx, ty] = pos(e); inside = true; kick(); };
    const onLeave = () => { inside = false; };
    fig.addEventListener("pointerenter", onEnter); fig.addEventListener("pointermove", onMove, { passive: true }); fig.addEventListener("pointerleave", onLeave);

    const tick = () => {
      raf = 0;
      if (!W) { if (inside) kick(); return; }
      const ox = px, oy = py;
      px += (tx - px) * 0.22; py += (ty - py) * 0.22;
      vx += ((px - ox) - vx) * 0.3; vy += ((py - oy) - vy) * 0.3;
      const sp = Math.hypot(vx, vy), R = Math.min(W, H) * 0.27;
      // trail mask (quarter res): fade, then stamp a blob stretched along the motion
      tctx.globalCompositeOperation = "destination-out"; tctx.fillStyle = `rgba(0,0,0,${inside ? 0.045 : 0.07})`; tctx.fillRect(0, 0, trail.width, trail.height);
      tctx.globalCompositeOperation = "source-over";
      if (inside) {
        const a = Math.atan2(vy, vx), sx = 1 + Math.min(sp * 0.04, 1.2);
        tctx.save(); tctx.translate(px / 4, py / 4); tctx.rotate(a); tctx.scale(sx, 1);
        const g = tctx.createRadialGradient(0, 0, 0, 0, 0, R / 4); g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(0.6, "rgba(0,0,0,.85)"); g.addColorStop(1, "rgba(0,0,0,0)");
        tctx.fillStyle = g; tctx.beginPath(); tctx.arc(0, 0, R / 4, 0, Math.PI * 2); tctx.fill(); tctx.restore();
        // particles streaming off the patch, flowing with the motion plus a slow swirl
        for (let n = 0, c = 3 + Math.min(sp * 0.3, 6); n < c && parts.length < 240; n++) {
          const ang = Math.random() * Math.PI * 2, rr = R * (0.55 + Math.random() * 0.5);
          parts.push({ x: px + Math.cos(ang) * rr, y: py + Math.sin(ang) * rr, vx: vx * 0.25 + Math.cos(ang + 1.57) * 0.9, vy: vy * 0.25 + Math.sin(ang + 1.57) * 0.9, life: 0, max: 40 + Math.random() * 40, s: (1.2 + Math.random() * 2.2) * dpr, gold: Math.random() < 0.35 });
        }
      }
      ctx.globalCompositeOperation = "source-over"; ctx.clearRect(0, 0, W, H);
      ctx.drawImage(gray, 0, 0);
      ctx.globalCompositeOperation = "destination-in"; ctx.imageSmoothingQuality = "high"; ctx.drawImage(trail, 0, 0, W, H);
      ctx.globalCompositeOperation = "source-over";
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.life++;
        if (p.life > p.max) { parts.splice(i, 1); continue; }
        const f = Math.sin(p.x * 0.012 + p.life * 0.05) + Math.cos(p.y * 0.012 - p.life * 0.04);
        p.vx += Math.cos(f * 2) * 0.05; p.vy += Math.sin(f * 2) * 0.05; p.x += p.vx; p.y += p.vy;
        ctx.globalAlpha = (1 - p.life / p.max) * 0.9; ctx.fillStyle = p.gold ? "#ffd27a" : "#ffffff";
        ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // keep running while the pointer is inside, particles remain, or the trail is still visible
      alive = inside || parts.length > 0 || (performance.now() - lastIn < 1800);
      if (inside) lastIn = performance.now();
      if (alive) raf = requestAnimationFrame(tick); else ctx.clearRect(0, 0, W, H);
    };
    let lastIn = 0;
    return () => { cancelAnimationFrame(raf); ro.disconnect(); fig.removeEventListener("pointerenter", onEnter); fig.removeEventListener("pointermove", onMove); fig.removeEventListener("pointerleave", onLeave); void active; };
  }, []);
  return <canvas ref={ref} className="h-flow" aria-hidden="true" />;
}
