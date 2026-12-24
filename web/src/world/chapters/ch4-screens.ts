import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { heroScreen, TWIN } from "../engine/kit";
import { interiorNow } from "../engine/kit-interior";
import { seeded } from "../engine/build";

// The three interns' left screens, live: each shows its bug until you have helped, then the same thing working. One small
// canvas for all three, redrawn a few times a second and only while one of them is in the picture.
const W = 340, H = 210, WORDS = ["BALLOON", "RIVER", "MOMO", "SCHOOL"];
/** The spelling words in round n: the same order every time, or shuffled (Fisher-Yates) once it is fixed. Pure. */
export const order = (n: number, fixed: boolean): string[] => { const a = [...WORDS]; if (fixed) { const r = seeded(7 + n * 31); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } } return a; };
/** The frog's height over the floor, seconds into a try (px; below 0 it is through the floor). Pure. */
export const frogY = (t: number, fixed: boolean): number => { const u = t % 2; return fixed ? Math.abs(Math.sin(u * Math.PI)) * 58 : 105 - 170 * u * u; };

type G = CanvasRenderingContext2D;
const text = (g: G, s: string, x: number, y: number, size: number, fill: string, align: CanvasTextAlign = "left") => { g.font = `800 ${size}px Arial, sans-serif`; g.textAlign = align; g.textBaseline = "middle"; g.fillStyle = fill; g.fillText(s, x, y); };
const DRAW: ((g: G, t: number, ok: boolean) => void)[] = [
  (g, t, ok) => { // the frog, the floor, and the floor's collider: off to one side, then where it belongs
    const sky = g.createLinearGradient(0, 0, 0, 160); sky.addColorStop(0, "#8fd6ff"); sky.addColorStop(1, "#e2f7ff"); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = "#7ac26a"; g.beginPath(); g.ellipse(80, 160, 110, 46, 0, 0, 7); g.ellipse(270, 164, 120, 54, 0, 0, 7); g.fill();
    g.fillStyle = "#5a3a22"; g.fillRect(0, 158, W, 52); g.fillStyle = "#4fa83a"; g.fillRect(0, 152, W, 12);
    const y = 140 - frogY(t, ok), x = 170, s = ok ? 1 + 0.12 * Math.cos((t % 1) * Math.PI * 2) : 1;
    g.save(); g.translate(x, y); g.scale(2 - s, s); g.fillStyle = "#2f9e3a"; g.beginPath(); g.ellipse(0, 0, 22, 16, 0, 0, 7); g.ellipse(-17, 11, 10, 6, 0, 0, 7); g.ellipse(17, 11, 10, 6, 0, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(-9, -14, 7, 0, 7); g.arc(9, -14, 7, 0, 7); g.fill(); g.fillStyle = "#14210f"; g.beginPath(); g.arc(-8, -14, 3.4, 0, 7); g.arc(10, -14, 3.4, 0, 7); g.fill(); g.restore();
    g.setLineDash([8, 6]); g.lineWidth = 3; g.strokeStyle = ok ? "#7dff6a" : "#ff5340"; g.strokeRect(ok ? 60 : 238, ok ? 152 : 96, ok ? 220 : 90, 26); g.setLineDash([]);
    if (!ok && t % 2 > 1) text(g, "!", x, 26, 34, "#ff3b2a", "center");
  },
  (g, t, ok) => { // round after round of spelling cards
    g.fillStyle = "#fff4d6"; g.fillRect(0, 0, W, H); const n = Math.floor(t / 1.3), u = (t % 1.3) / 1.3; g.fillStyle = "#e0408a"; g.fillRect(0, 0, W, 36); text(g, `ROUND ${(n % 9) + 1}`, 14, 19, 20, "#fff"); text(g, ok ? "shuffled" : "same again", W - 14, 19, 15, "#ffe3f0", "right");
    order(n, ok).forEach((w, i) => { const x = 14 + (1 - Math.min(1, Math.max(0, u * 5 - i * 0.5))) * 40; g.fillStyle = ["#3c9ae8", "#3cbf6a", "#f08a3c", "#8a5ad6"][WORDS.indexOf(w)]; g.beginPath(); g.roundRect(x, 46 + i * 40, W - 28, 34, 8); g.fill(); text(g, `${i + 1}`, x + 14, 64 + i * 40, 18, "rgba(255,255,255,.75)"); text(g, w, x + 44, 64 + i * 40, 21, "#fff"); });
  },
  (g, t, ok) => { // the profiler: every frame's time against the line it has to stay under
    g.fillStyle = "#14181e"; g.fillRect(0, 0, W, H); g.fillStyle = "#232a33"; for (let i = 0; i < 5; i++) g.fillRect(12, 62 + i * 30, W - 24, 1);
    const n = Math.floor(t * (ok ? 14 : 5)); for (let i = 0; i < 42; i++) { const r = Math.abs(Math.sin((n + i) * 12.9898) * 43758.5) % 1, h = ok ? 16 + r * 7 : 58 + r * 40 + ((n + i) % 7 ? 0 : 38); g.fillStyle = ok ? "#5fdc72" : h > 120 ? "#ff5340" : "#ffb03a"; g.fillRect(13 + i * 7.5, 196 - h, 6, h); }
    g.fillStyle = "#e9eef5"; g.fillRect(12, 164, W - 24, 2); text(g, ok ? "60 FPS" : "14 FPS", 14, 24, 28, ok ? "#7dff8c" : "#ff7a5c"); text(g, ok ? "38 draw calls" : "412 draw calls", W - 14, 24, 17, "#c8d2de", "right");
  },
];

/** The screens for desks at `xs`, z. */
export function liveScreens(xs: number[], z: number) {
  const canvas = typeof document === "undefined" ? null : document.createElement("canvas"); if (canvas) { canvas.width = W * 3; canvas.height = H; }
  const g = canvas?.getContext("2d", { willReadFrequently: true }) ?? null, map = canvas ? new THREE.CanvasTexture(canvas) : null; if (map) map.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.1, 1.1, 1.1), toneMapped: false }), tw = interiorNow() ? TWIN : 0, fixed: (number | null)[] = xs.map(() => null); let seen = true, next = 0, now = 0;
  const mesh = new THREE.Mesh(mergeGeometries(xs.map((x, k) => { // each exactly on its monitor's glass
    const h = heroScreen(mat, x - tw, z), geo = h.geometry.clone(), uv = geo.getAttribute("uv"); for (let i = 0; i < uv.count; i++) uv.setX(i, (k + uv.getX(i)) / 3); h.updateMatrix(); return geo.applyMatrix4(h.matrix);
  }))!, mat);
  mesh.name = "live-screens"; mesh.onBeforeRender = () => { seen = true; };
  const paint = () => { if (!g || !map) return; DRAW.forEach((d, k) => { const f = fixed[k]; g.save(); g.beginPath(); g.rect(k * W, 0, W, H); g.clip(); g.translate(k * W, 0); d(g, now + k * 0.7, f !== null && now >= f); g.restore(); }); map.needsUpdate = true; };
  paint();
  return { mesh, update(t: number) { now = t; if (seen && t >= next) { next = t + 0.08; seen = false; paint(); } }, /** This one works now (in `after` seconds: while you say why). */ fix(k: number, after = 0) { fixed[k] ??= now + after; } };
}
