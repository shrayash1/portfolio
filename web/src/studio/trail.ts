// The climb's 3D: a stone stair up the ridge, seen by someone walking it. The boards (real HTML) and the drawing (stairs, posts, firs on a
// canvas) go through the same small camera, so a board's posts always stand on the stairs. Distances are in stops: 0 is the first, 4 the last.
export const LENS = 1100, STOP = 1750, LAST = 4;

/** Sideways drift of the path at t stops up, px: always a little to the right, so the next board shows beside this one, winding in between. */
export const bend = (t: number) => 150 * t + 120 * Math.sin(2 * Math.PI * t);
/** How big something t stops up looks to a walker at `at`: 1 beside him, less ahead, more once he passes it (0: behind him). */
export function scale(t: number, at: number) {
  const far = LENS + (t - at) * STOP;
  return far < LENS * 0.3 ? 0 : LENS / far;
}
/** Scroll 0..1 to stops: he slows down at each one and walks between them. */
export function walk(p: number) {
  const at = Math.min(1, Math.max(0, p)) * LAST, i = Math.min(LAST - 1, Math.floor(at)), k = Math.min(1, Math.max(0, (at - i - 0.13) / 0.74));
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
type Pine = { t: number; side: number; h: number; kind: number };
const PINES: Pine[] = Array.from({ length: 54 }, (_, i) => ({ t: -0.2 + (i / 54) * (LAST + 2.4) + rnd() * 0.05, side: (i % 2 ? 1 : -1) * (560 + rnd() * 1300), h: 380 + rnd() * 330, kind: (i * 7) % 4 }));
const FIR = [220, 640] as const, HAZE = [[0, 1], [0.28, 0.6], [0.5, 0.4], [0.68, 0.3]]; // one painted fir in the sheet; near to far: how much evening air covers them, and how large a copy is enough

/** The painted firs (public/img/scene-pines.webp, four in a row), once for each distance: the further away, the more they take the colour of the air. */
export const hazed = (sheet: HTMLImageElement) => HAZE.map(([k, size]) => {
  const el = document.createElement("canvas"); el.width = sheet.naturalWidth * size; el.height = sheet.naturalHeight * size; const c = el.getContext("2d")!;
  c.drawImage(sheet, 0, 0, el.width, el.height); c.globalCompositeOperation = "source-atop"; c.fillStyle = `rgb(74 62 128 / ${k})`; c.fillRect(0, 0, el.width, el.height); return el;
});
const STEPS = 13; // stairs from one stop to the next
const mix = (a: number[], b: number[], k: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(" ")})`;

export function drawTrail(c: CanvasRenderingContext2D, v: View, at: number, firs: HTMLCanvasElement[]) {
  c.clearRect(0, 0, v.w, v.h);
  const things: [number, () => void][] = [];
  for (let k = Math.ceil((at - 0.4) * STEPS); k < (LAST + 0.7) * STEPS; k++) {
    const t = k / STEPS, open = t > LAST - 0.75; // the last stretch isn't built yet: only every second step is there, and only its outline
    if (open && k % 2) continue;
    things.push([t, () => {
      const a = place(v, at, t), b = place(v, at, t + 0.62 / STEPS); if (!a.s || !b.s) return;
      const w = 118 + ((k * 37) % 5) * 5, air = Math.min(1, Math.max(0, (t - at) / 3.4)), up = 15 * a.s;
      c.beginPath(); c.moveTo(a.x - w * a.s, a.y - up); c.lineTo(a.x + w * a.s, a.y - up); c.lineTo(b.x + w * b.s, b.y - up); c.lineTo(b.x - w * b.s, b.y - up); c.closePath();
      if (open) { c.lineWidth = Math.max(0.8, 2.4 * a.s); c.strokeStyle = "#ffd27a"; c.stroke(); return; }
      c.fillStyle = c.strokeStyle = mix([150, 126, 158], [112, 92, 150], air); c.fill(); c.lineJoin = "round"; c.lineWidth = 12 * a.s; c.stroke(); // worn stone: no sharp corners
      c.fillStyle = mix([84, 66, 108], [78, 64, 118], air); c.fillRect(a.x - w * a.s, a.y - up, 2 * w * a.s, up);
      c.fillStyle = "rgb(255 190 140 / .55)"; c.fillRect(a.x - w * a.s, a.y - up, 2 * w * a.s, Math.max(0.6, 1.6 * a.s)); // the low sun on the edge
    }]);
  }
  v.boards.forEach(({ half, foot }, i) => things.push([i, () => { // the two posts a board stands on
    const p = place(v, at, i); if (!p.s) return;
    c.globalAlpha = fade(i, at); c.fillStyle = "#6a4634"; for (const q of [-1, 1]) c.fillRect(p.x + q * half * 0.72 * p.s - 5 * p.s, p.y - foot * p.s, 10 * p.s, foot * p.s + 4 * p.s); c.globalAlpha = 1;
  }]));
  if (firs.length) for (const { t, side, h, kind } of PINES) things.push([t, () => {
    const p = place(v, at, t, side), H = h * p.s, w = (H * FIR[0]) / FIR[1]; if (!p.s || p.x < -w || p.x > v.w + w) return;
    const seen = Math.min(1, Math.max(0, (2.6 - p.s) / 0.9), Math.max(0, (1.75 - (t - at)) / 0.6), side < 0 ? 1 : Math.max(0, (p.x / v.w - 0.88) / 0.05)); if (!seen) return; // out of the mist at the mountain's foot; on the right only at the edge, never in front of the peak or the sun
    c.globalAlpha = seen; const l = Math.min(3, Math.max(0, Math.round((t - at) * 2))), z = HAZE[l][1];
    c.drawImage(firs[l], kind * FIR[0] * z, 0, FIR[0] * z, FIR[1] * z, p.x - w / 2, p.y - H * 0.96, w, H); c.globalAlpha = 1;
  }]);
  things.sort((a, b) => b[0] - a[0]).forEach(([, draw]) => draw());
}
/** A board fades as he walks past it, and comes into view two stops away. */
export const fade = (i: number, at: number) => Math.min(1, Math.max(0, at > i ? 1 - (at - i) * 3.4 : (2.6 - (i - at)) / 0.6));
