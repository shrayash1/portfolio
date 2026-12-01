// Rowing on Phewa Lake to the temple island: a pure simulation (no DOM), drawn by MiniGame.tsx. Top-down, canvas px,
// y DOWN. Each oar stroke pushes the boat on and turns it away from that side: alternate left and right to go straight
// (the same oar twice in a row pulls less). The breeze drifts you east; other boats are in the way. Reach the island:
// your time, and back to the boat hire for another go.
export const W = 320, H = 180;
export const START = { x: 60, y: 160 }, ISLAND = { x: 250, y: 42, r: 20 };
export const STROKE = 22, TURN = 1.1, WIND = 5; // px/s per stroke, rad/s per stroke, the breeze (px/s east)

export interface Boat { x: number; y: number; a: number; v: number; w: number } // a: heading (0 = up the screen), clockwise
export interface Row {
  boat: Boat; last: "l" | "r" | null; lastT: number; t: number; best: number; won: boolean; trips: number;
  others: { x: number; y: number; vx: number }[]; done: number; // done: the "you made it" banner, counting down
}

export const create = (): Row => ({
  boat: { x: START.x, y: START.y, a: 0.5, v: 0, w: 0 }, last: null, lastT: 0, t: 0, best: 0, won: false, trips: 0, done: 0,
  others: [{ x: 120, y: 110, vx: 7 }, { x: 220, y: 92, vx: -6 }, { x: 170, y: 64, vx: 5 }],
});

/** One oar stroke: "l" turns the boat right (clockwise), "r" left; alternating pulls full, the same oar again half. */
export function stroke(s: Row, side: "l" | "r") {
  if (s.done > 0) return;
  const k = s.last === side && s.t - s.lastT < 0.7 ? 0.5 : 1;
  s.boat.v += STROKE * k; s.boat.w += (side === "l" ? TURN : -TURN) * k;
  s.last = side; s.lastT = s.t;
}

export function step(s: Row, dt: number): Row {
  dt = Math.min(dt, 0.05); s.t += dt;
  for (const o of s.others) { o.x += o.vx * dt; if (o.x < 30 || o.x > 290) o.vx *= -1; }
  if (s.done > 0) { if ((s.done -= dt) <= 0) { const n = create(); Object.assign(s, { ...n, best: s.best, won: s.won, trips: s.trips }); } return s; }
  const b = s.boat;
  b.a += b.w * dt; b.w *= Math.exp(-dt * 3); b.v *= Math.exp(-dt * 0.9);
  b.x += Math.sin(b.a) * b.v * dt + WIND * dt; b.y -= Math.cos(b.a) * b.v * dt;
  b.x = Math.min(W - 8, Math.max(8, b.x)); b.y = Math.min(H - 10, Math.max(8, b.y)); // the shores
  for (const o of s.others) { const dx = b.x - o.x, dy = b.y - o.y, d = Math.hypot(dx, dy); if (d < 16 && d > 0) { b.x = o.x + (dx / d) * 16; b.y = o.y + (dy / d) * 16; b.v *= 0.4; } } // a bump: slowed
  if (Math.hypot(b.x - ISLAND.x, b.y - ISLAND.y) < ISLAND.r + 6) { // made it
    s.trips++; s.won = true; s.best = s.best ? Math.min(s.best, s.t) : s.t; s.done = 2.5; b.v = 0; b.w = 0;
  }
  return s;
}
