import type { Canvas2, MakeCanvas } from "./types";

// "Road of lives" start-screen backdrop (approved prototype, concept 1). The sky + sun is pre-rendered once;
// the rest is a few dozen paths per frame. The shared film painters are static and parameterised per film, so the
// animated peaks / roofs / flags / leaves are drawn here directly (they scroll and wave with t).
const TAU = Math.PI * 2;
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export interface Road { w: number; h: number; sky: Canvas2 }

export function buildRoad(w: number, h: number, make: MakeCanvas): Road {
  const sky = make(w, h), c = sky.getContext("2d")!, hz = h * 0.58;
  const g = c.createLinearGradient(0, 0, 0, hz);
  g.addColorStop(0, "#14284f"); g.addColorStop(0.55, "#a0405f"); g.addColorStop(1, "#ff9a62");
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const sx = w * 0.62, sy = hz - h * 0.04, sg = c.createRadialGradient(sx, sy, 0, sx, sy, h * 0.7);
  sg.addColorStop(0, "rgba(255,230,160,.95)"); sg.addColorStop(0.12, "rgba(255,190,110,.55)"); sg.addColorStop(1, "rgba(255,140,90,0)");
  c.fillStyle = sg; c.fillRect(0, 0, w, hz + 10);
  c.fillStyle = "#fff1c8"; c.beginPath(); c.arc(sx, sy, h * 0.045, 0, TAU); c.fill();
  return { w, h, sky };
}

/** Draws one frame at time t (seconds). Himalaya + stupa roofs slowly give way to a Maryland skyline (m: 0 to 1 to 0). */
export function drawRoad(c: CanvasRenderingContext2D, r: Road, t: number) {
  const { w, h } = r, hz = h * 0.58, m = 0.5 - 0.5 * Math.cos(t * 0.12);
  c.drawImage(r.sky as CanvasImageSource, 0, 0);
  const peaks = (col: string, base: number, amp: number, f: number, sp: number, al: number) => {
    c.globalAlpha = al; c.fillStyle = col; c.beginPath(); c.moveTo(0, hz + 2);
    for (let x = 0; x <= w + 6; x += 6) { const u = x * f + t * sp; c.lineTo(x, base - amp * ((1 - Math.abs(Math.sin(u))) * 0.7 + (1 - Math.abs(Math.sin(u * 2.3 + 1))) * 0.3)); }
    c.lineTo(w, hz + 2); c.closePath(); c.fill(); c.globalAlpha = 1;
  };
  peaks("#c06a78", hz - h * 0.02, h * 0.34, 0.011, 0.03, 0.9 * (1 - m * 0.8));
  peaks("#2f4a8a", hz, h * 0.2, 0.017, 0.06, 1 - m * 0.7);
  // stupa rooftops, scrolling
  const cell = Math.max(50, w * 0.09), scroll = t * 18, k0 = Math.floor(scroll / cell), n = Math.ceil(w / cell) + 2;
  c.fillStyle = "#12254f"; c.globalAlpha = 1 - m;
  for (let i = 0; i < n; i++) {
    const k = k0 + i, x0 = i * cell - (scroll % cell), hh = hash(k) * 0.5 + 0.5;
    if (hash(k + 99) < 0.55) {
      const cx = x0 + cell / 2, bw = cell * 0.7, by = hz + 2;
      c.fillRect(cx - bw / 2, by - cell * 0.22, bw, cell * 0.22);
      for (let s = 0; s < 3; s++) { const rw = bw * (1 - s * 0.22), ry = by - cell * (0.22 + s * 0.2 * hh); c.beginPath(); c.moveTo(cx - rw * 0.62, ry); c.lineTo(cx + rw * 0.62, ry); c.lineTo(cx + rw * 0.3, ry - cell * 0.17 * hh); c.lineTo(cx - rw * 0.3, ry - cell * 0.17 * hh); c.closePath(); c.fill(); }
      const ty = by - cell * (0.22 + 0.66 * hh) - cell * 0.2;
      c.fillRect(cx - 1, ty, 2, cell * 0.2);
      c.fillStyle = "#ffcf6a"; c.beginPath(); c.arc(cx, ty, 2.5, 0, TAU); c.fill(); c.fillStyle = "#12254f";
    } else { c.beginPath(); c.moveTo(x0 + cell * 0.2, hz + 2); c.lineTo(x0 + cell * 0.5, hz - cell * 0.34 * hh); c.lineTo(x0 + cell * 0.9, hz + 2); c.closePath(); c.fill(); }
  }
  // Maryland skyline fades in
  c.globalAlpha = m; c.fillStyle = "#0f1d44";
  for (let i = 0; i < n * 2; i++) {
    const k = k0 * 2 + i + 500, bw2 = cell * 0.5, bx = i * bw2 - (scroll % cell), bh = cell * (0.35 + hash(k) * 1.1);
    c.fillRect(bx, hz + 2 - bh, bw2 - 2, bh); c.fillStyle = "rgba(255,205,110,.8)";
    for (let wy = hz - bh + 6; wy < hz - 4; wy += 9) for (let wx = bx + 4; wx < bx + bw2 - 6; wx += 8) if (hash(k * 7 + wx * 0.13 + wy) > 0.65) c.fillRect(wx, wy, 2, 3);
    c.fillStyle = "#0f1d44";
  }
  c.globalAlpha = 1;
  // near hills
  c.fillStyle = "#17131a"; c.beginPath(); c.moveTo(0, h); c.lineTo(0, hz + 4);
  for (let x = 0; x <= w + 8; x += 8) c.lineTo(x, hz + 4 + Math.sin(x * 0.012 + t * 0.1) * h * 0.012);
  c.lineTo(w, h); c.closePath(); c.fill();
  // road
  const N = 36, rc = (z: number) => w * 0.5 + Math.sin(z * 4.2 - t * 0.5) * w * 0.16 * z;
  let prevY = hz;
  for (let j = 1; j <= N; j++) {
    const z = Math.pow(j / N, 1.8), y = hz + (h - hz) * z, cx2 = rc(z), hw = 3 + z * w * 0.38;
    const cz = Math.pow((j - 1) / N, 1.8), cxp = rc(cz), hwp = 3 + cz * w * 0.38, stripe = Math.floor((1 / (z + 0.05)) * 1.2 - t * 3) % 2 === 0;
    c.fillStyle = stripe ? "#252029" : "#25202b";
    c.beginPath(); c.moveTo(cxp - hwp, prevY); c.lineTo(cxp + hwp, prevY); c.lineTo(cx2 + hw, y); c.lineTo(cx2 - hw, y); c.closePath(); c.fill();
    if (stripe) { const dw = Math.max(0.6, z * 5); c.fillStyle = "rgba(255,200,120,.85)"; c.beginPath(); c.moveTo(cxp - dw, prevY); c.lineTo(cxp + dw, prevY); c.lineTo(cx2 + dw, y); c.lineTo(cx2 - dw, y); c.closePath(); c.fill(); }
    prevY = y;
  }
  // the car
  const cz2 = 0.5, cy2 = hz + (h - hz) * Math.pow(cz2, 1.8), sc = h * 0.0022 * (1 + cz2) * 3.2, bob = Math.sin(t * 9) * 0.6 * sc;
  c.save(); c.translate(rc(cz2), cy2 + bob); c.scale(sc, sc);
  c.fillStyle = "rgba(0,0,0,.35)"; c.fillRect(-12, 0, 24, 3);
  c.fillStyle = "#ff6b5a"; c.fillRect(-11, -8, 22, 8); c.fillStyle = "#b83c4a"; c.fillRect(-7, -13, 14, 6);
  c.fillStyle = "#ffe9b0"; c.fillRect(-5, -12, 4, 4); c.fillRect(1, -12, 4, 4);
  c.fillStyle = "#ff3030"; c.fillRect(-11, -6, 3, 2); c.fillRect(8, -6, 3, 2);
  c.fillStyle = "#110e13"; c.fillRect(-9, -1, 5, 3); c.fillRect(4, -1, 5, 3);
  c.restore();
  // prayer flags
  const cols = ["#4aa3ff", "#fff6e6", "#ff5a5a", "#5fd08a", "#ffd34a"];
  c.strokeStyle = "rgba(255,246,230,.6)"; c.lineWidth = 1; c.beginPath(); c.moveTo(0, h * 0.14); c.quadraticCurveTo(w * 0.5, h * 0.24, w, h * 0.1); c.stroke();
  for (let i = 0; i < 14; i++) {
    const u = (i + 0.5) / 14, py = mix(mix(h * 0.14, h * 0.24, u), mix(h * 0.24, h * 0.1, u), u) + Math.sin(t * 2 + i) * 1.5;
    c.fillStyle = cols[i % 5]; c.globalAlpha = 0.85; c.fillRect(u * w - 4, py, 8, 7 + Math.sin(t * 3 + i) * 1.5);
  }
  // leaves
  for (let i = 0; i < 22; i++) {
    const lx = (((hash(i) * w - t * (14 + hash(i + 3) * 22)) % w) + w) % w, ly = (hash(i + 9) * h * 0.9 + t * (10 + hash(i + 5) * 14) + Math.sin(t + i) * 14) % (h * 0.9);
    c.fillStyle = i % 3 ? "#ffb347" : "#e8407e"; c.globalAlpha = 0.7; c.save(); c.translate(lx, ly + h * 0.05); c.rotate(t * 2 + i); c.fillRect(-2, -1, 4, 2); c.restore();
  }
  c.globalAlpha = 1;
}
