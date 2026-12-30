// The climb's 3D: a stone stair up the ridge, seen by someone walking it. The boards (real HTML) and the drawing (stairs, posts, pines on a
// canvas) go through the same small camera, so a board's posts always stand on the stairs. Distances are in stops: 0 is the first, 4 the last.
export const LENS = 1100, STOP = 1750, LAST = 4;

/** Sideways drift of the path at t stops up, px: always a little to the right, so the next board shows beside this one, winding in between. */
export const bend = (t: number) => 150 * t + 120 * Math.sin(2 * Math.PI * t);
/** How big something t stops up looks to a walker at `at`: 1 beside him, less ahead, more once he passes it (0: behind him). */
export function scale(t: number, at: number) {
  const far = LENS + (t - at) * STOP;
  return far < LENS * 0.3 ? 0 : LENS / far;
}
/** Scroll 0..1 to stops: he rests at each one and walks between them. */
export function walk(p: number) {
  const at = Math.min(1, Math.max(0, p)) * LAST, i = Math.min(LAST - 1, Math.floor(at)), k = Math.min(1, Math.max(0, (at - i - 0.22) / 0.56));
  return i + k * k * (3 - 2 * k);
}

export type View = { w: number; h: number; ox: number; oy: number; fx: number; fy: number; boards: { half: number; foot: number }[] };
/** Where the point t stops up, `side` px beside the path, lands on screen. (ox, oy) is where everything far away meets, (fx, fy) where he stands. */
export function place(v: View, at: number, t: number, side = 0) {
  const s = scale(t, at);
  return { s, x: v.ox + (v.fx + bend(t) - bend(at) + side - v.ox) * s, y: v.oy + (v.fy - v.oy) * s };
}

let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
type Pine = { t: number; side: number; h: number };
const PINES: Pine[] = Array.from({ length: 74 }, (_, i) => ({ t: -0.2 + (i / 74) * (LAST + 2.4) + rnd() * 0.05, side: (i % 2 ? 1 : -1) * (500 + rnd() * 1100), h: 300 + rnd() * 330 }));
const STEPS = 13; // stairs from one stop to the next
const mix = (a: number[], b: number[], k: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(" ")})`;

export function drawTrail(c: CanvasRenderingContext2D, v: View, at: number) {
  c.clearRect(0, 0, v.w, v.h);
  const things: [number, () => void][] = [];
  for (let k = Math.ceil((at - 0.4) * STEPS); k < (LAST + 0.7) * STEPS; k++) {
    const t = k / STEPS, open = t > LAST - 0.75; // the last stretch isn't built yet: only every second step is there, and only its outline
    if (open && k % 2) continue;
    things.push([t, () => {
      const a = place(v, at, t), b = place(v, at, t + 0.62 / STEPS); if (!a.s || !b.s) return;
      const w = 118 + ((k * 37) % 5) * 5, air = Math.min(1, Math.max(0, (t - at) / 3.4)), up = 15 * a.s;
      c.beginPath(); c.moveTo(a.x - w * a.s, a.y - up); c.lineTo(a.x + w * a.s, a.y - up); c.lineTo(b.x + w * b.s, b.y - up); c.lineTo(b.x - w * b.s, b.y - up); c.closePath();
      if (open) { c.lineWidth = Math.max(0.8, 2.4 * a.s); c.strokeStyle = "#ffb48a"; c.stroke(); return; }
      c.fillStyle = mix([150, 126, 158], [112, 92, 150], air); c.fill();
      c.fillStyle = mix([84, 66, 108], [78, 64, 118], air); c.fillRect(a.x - w * a.s, a.y - up, 2 * w * a.s, up);
      c.fillStyle = "rgb(255 190 140 / .55)"; c.fillRect(a.x - w * a.s, a.y - up, 2 * w * a.s, Math.max(0.6, 1.6 * a.s)); // the low sun on the edge
    }]);
  }
  v.boards.forEach(({ half, foot }, i) => things.push([i, () => { // the two posts a board stands on
    const p = place(v, at, i); if (!p.s) return;
    c.globalAlpha = fade(i, at); c.fillStyle = "#6a4634"; for (const q of [-1, 1]) c.fillRect(p.x + q * half * 0.72 * p.s - 5 * p.s, p.y - foot * p.s, 10 * p.s, foot * p.s + 4 * p.s); c.globalAlpha = 1;
  }]));
  for (const { t, side, h } of PINES) things.push([t, () => {
    const p = place(v, at, t, side); if (!p.s || p.x < -h * p.s || p.x > v.w + h * p.s) return;
    c.globalAlpha = Math.min(1, Math.max(0, (2.6 - p.s) / 0.9), Math.max(0, 3.1 - (t - at))); c.fillStyle = mix([19, 17, 52], [44, 42, 98], Math.min(1, Math.max(0, (t - at) / 4)));
    c.beginPath(); c.moveTo(p.x, p.y - h * p.s);
    for (let k = 1; k <= 6; k++) { const y = p.y - h * p.s * (1 - k / 6.4), r = h * p.s * (0.055 + 0.032 * k); c.lineTo(p.x + r, y); if (k < 6) c.lineTo(p.x + r * 0.45, y - h * p.s * 0.02); }
    for (let k = 6; k >= 1; k--) { const y = p.y - h * p.s * (1 - k / 6.4), r = h * p.s * (0.055 + 0.032 * k); if (k < 6) c.lineTo(p.x - r * 0.45, y - h * p.s * 0.02); c.lineTo(p.x - r, y); }
    c.closePath(); c.fill(); c.fillRect(p.x - h * p.s * 0.018, p.y - h * p.s * 0.08, h * p.s * 0.036, h * p.s * 0.1); c.globalAlpha = 1;
  }]);
  things.sort((a, b) => b[0] - a[0]).forEach(([, draw]) => draw());
}
/** A board fades as he walks past it, and comes into view two stops away. */
export const fade = (i: number, at: number) => Math.min(1, Math.max(0, at > i ? 1 - (at - i) * 3.4 : (2.6 - (i - at)) / 0.6));
