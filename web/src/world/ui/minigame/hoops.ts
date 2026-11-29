// The NCIT court's free throws: a pure simulation (no DOM), drawn by MiniGame.tsx. World units are canvas px, x to the
// right and y UP from the floor (the screen row FLOOR). Drag back from anywhere and let go: the ball flies the other way.
export const W = 320, H = 180, FLOOR = 160;
export const G = 420; // px/s²
export const BALL_R = 6, RIM = 15, RIM_R = 2; // RIM: half the opening, rim centre to each rim edge
export const K = 3.2, VMAX = 520, MIN_PULL = 6; // launch speed per px of pull, its cap, the smallest drag that throws
export const GOAL = 5; // baskets in a row for a level
export const HAND = { x: 46, y: 46 }; // where the ball leaves the hand
const PREVIEW_T = 0.3; // the aiming arc shows this much of the flight: the skill is judging the rest

export interface Ball { x: number; y: number; vx: number; vy: number; age: number; bounces: number; made: boolean }
// score: baskets in a row (a miss starts again); best: this session's best streak; won: a level was cleared at some point;
// level / miss / swish: flash timers ("Level N complete!", "Miss", "Swish!"); cleared: the level just completed
export interface Hoops { ball: Ball | null; score: number; best: number; won: boolean; level: number; cleared: number; miss: number; swish: number; t: number }

export const create = (): Hoops => ({ ball: null, score: 0, best: 0, won: false, level: 0, cleared: 0, miss: 0, swish: 0, t: 0 });

export const levelOf = (score: number) => 1 + Math.floor(score / GOAL);

/** The rim centre at a level and time: further and higher each level (up to level 6), sliding side to side from level 3. */
export function hoopAt(level: number, t: number) {
  const n = Math.min(level - 1, 5), amp = level >= 3 ? Math.min(24, 8 * (level - 2)) : 0;
  return { x: 200 + 12 * n + amp * Math.sin(t * 0.9), y: 86 + 6 * n };
}

/** The throw for a drag (release minus press, in canvas px; screen y down): back and down throws up and forward. */
export function launch(px: number, py: number) {
  let vx = -px * K, vy = py * K;
  const v = Math.hypot(vx, vy);
  if (v > VMAX) { vx *= VMAX / v; vy *= VMAX / v; }
  return { vx, vy };
}

/** The first part of the arc a drag would throw (for the aiming dots). */
export function preview(px: number, py: number) {
  const { vx, vy } = launch(px, py), out: { x: number; y: number }[] = [];
  for (let t = 0; t <= PREVIEW_T + 1e-9; t += 0.03) out.push({ x: HAND.x + vx * t, y: HAND.y + vy * t - 0.5 * G * t * t });
  return out;
}

/** Throws, if the ball is in the hand and the drag is long enough. */
export function shoot(s: Hoops, px: number, py: number): boolean {
  if (s.ball || Math.hypot(px, py) < MIN_PULL) return false;
  s.ball = { x: HAND.x, y: HAND.y, ...launch(px, py), age: 0, bounces: 0, made: false };
  return true;
}

// the ball off a fixed point (a rim edge): pushed out and reflected, losing some speed
function bounceOff(b: Ball, px: number, py: number, r: number) {
  const dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy);
  if (d >= r || d === 0) return;
  const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
  b.x = px + nx * r; b.y = py + ny * r;
  if (vn < 0) { b.vx -= 1.6 * vn * nx; b.vy -= 1.6 * vn * ny; }
}

export function step(s: Hoops, dt: number): Hoops {
  dt = Math.min(dt, 0.05);
  s.level = Math.max(0, s.level - dt); s.miss = Math.max(0, s.miss - dt); s.swish = Math.max(0, s.swish - dt);
  const b = s.ball, n = Math.ceil(dt * 240), h = dt / n;
  for (let i = 0; i < n && b; i++) {
    s.t += h;
    const hp = hoopAt(levelOf(s.score), s.t), board = hp.x + RIM + 3, y0 = b.y;
    b.x += b.vx * h; b.y += b.vy * h - 0.5 * G * h * h; b.vy -= G * h; b.age += h; // exact under constant gravity
    if (!b.made && y0 > hp.y && b.y <= hp.y && Math.abs(b.x - hp.x) < RIM - RIM_R) { b.made = true; s.swish = 0.9; } // down through the rim
    bounceOff(b, hp.x - RIM, hp.y, RIM_R + BALL_R); bounceOff(b, hp.x + RIM, hp.y, RIM_R + BALL_R);
    if (b.vx > 0 && b.x + BALL_R >= board && b.x < board && b.y > hp.y - 2 && b.y < hp.y + 36) { b.x = board - BALL_R; b.vx *= -0.55; } // the backboard
    if (b.y - BALL_R <= 0 && b.vy < 0) { b.y = BALL_R; b.vy *= -0.5; b.vx *= 0.7; b.bounces++; } // the floor
  }
  if (!b) { s.t += dt; return s; }
  if (b.bounces >= 2 || b.x > W + 20 || b.x < -20 || b.age > 4) { // this throw is over: count it, the next ball is in the hand
    s.ball = null;
    if (b.made) {
      s.best = Math.max(s.best, ++s.score);
      if (s.score % GOAL === 0) { s.won = true; s.level = 1.4; s.cleared = s.score / GOAL; } // "Level N complete!", and it goes on
    } else { s.score = 0; s.miss = 0.8; }
  }
  return s;
}
