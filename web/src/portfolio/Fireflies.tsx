import { useEffect, useRef } from "react";

/** Fireflies drifting behind the cards. They fade in as the sky turns to night and drift with the scroll. */
export function Fireflies({ count }: { count: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    let w = 0, h = 0, raf = 0, lastY = scrollY, push = 0;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const fl = Array.from({ length: count }, (_, i) => ({
      x: (i * 0.618034) % 1, y: (i * 0.381966 + 0.13) % 1, r: 1.2 + (i % 4) * 0.55,
      ph: i * 1.7, sp: 0.25 + (i % 5) * 0.08, depth: 0.4 + (i % 3) * 0.3,
    }));
    const size = () => { w = innerWidth; h = innerHeight; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size();
    addEventListener("resize", size);
    const tick = (t: number) => {
      const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      const q = scrollY / max;
      // night: starts about 40% down the page, full by 75%
      const night = Math.min(1, Math.max(0, (q - 0.4) / 0.35));
      push += ((scrollY - lastY) * 0.35 - push) * 0.1; lastY = scrollY;
      ctx.clearRect(0, 0, w, h);
      if (night > 0.01 && !document.hidden) {
        for (const f of fl) {
          const s = t / 1000;
          const px = ((f.x * w + Math.sin(s * f.sp + f.ph) * 40 * f.depth) % w + w) % w;
          const py = (((f.y * h - push * f.depth * 3 + Math.cos(s * f.sp * 0.8 + f.ph) * 30) % h) + h) % h;
          const glow = (0.35 + 0.65 * Math.max(0, Math.sin(s * 1.3 + f.ph * 2))) * night;
          const R = f.r * 7;
          const g = ctx.createRadialGradient(px, py, 0, px, py, R);
          g.addColorStop(0, `rgba(255,226,140,${0.95 * glow})`);
          g.addColorStop(0.3, `rgba(255,190,90,${0.4 * glow})`);
          g.addColorStop(1, "rgba(255,170,60,0)");
          ctx.fillStyle = g;
          ctx.fillRect(px - R, py - R, R * 2, R * 2);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", size); };
  }, [count]);
  return <canvas ref={ref} className="fireflies" aria-hidden="true" />;
}
