// "The square that jumps": the owner's first game, as a tiny pure simulation. It runs until the player quits. Units are canvas pixels on a W × H
// screen; y is the square's height above the ground (up is +). step() mutates the state and returns it.
export const W = 320, H = 180, GROUND = 146; // GROUND: the screen row the ground line is drawn at
export const PX = 56, SIZE = 18; // the square's left edge and size
export const GRAVITY = 1500, JUMP = 520, SPEED = 150; // px/s², px/s, px/s
export const GOAL = 5; // blocks a level
const AIR = (2 * JUMP) / GRAVITY; // seconds in the air, ground to ground
const START_GAP = 170;

export interface Block { x: number; w: number; h: number; passed: boolean }
// won: GOAL was reached at some point (it stays set); best: the best score this session; level: the "level complete" flash
// timer; cleared: the level just completed (for the flash: "Level 2 complete!")
// v: the scroll speed now (it eases toward the level's speed); dist: the distance scrolled (the ground and the backdrop follow it)
export interface Jumper { y: number; vy: number; blocks: Block[]; score: number; best: number; won: boolean; level: number; cleared: number; gap: number; seed: number; flash: number; t: number; v: number; dist: number }

export const create = (seed = 1): Jumper => ({ y: 0, vy: 0, blocks: [], score: 0, best: 0, won: false, level: 0, cleared: 0, gap: START_GAP, seed, flash: 0, t: 0, v: SPEED, dist: 0 });

/** The level being played: every GOAL blocks cleared in this run is a level (a hit starts again at 1). */
export const levelOf = (score: number) => 1 + Math.floor(score / GOAL);
/** The scroll speed at a level: 10% faster each level, capped at +60%. */
export const speedOf = (level: number) => SPEED * Math.min(1.6, 1 + 0.1 * (level - 1));

const rnd = (s: Jumper) => (s.seed = (s.seed * 16807) % 2147483647 || 1) / 2147483647;

/** One animation frame of the overlay: advances the run unless frozen (page hidden, or the game paused under the pause
 *  menu), and returns the new "last frame" time, so a long freeze never turns into one huge step on resume. */
export function frame(s: Jumper, last: number, now: number, jump: boolean, frozen: boolean): number {
  if (!frozen) step(s, (now - last) / 1000, jump);
  return now;
}

export function step(s: Jumper, dt: number, jump: boolean): Jumper {
  dt = Math.min(dt, 0.05);
  s.t += dt;
  s.flash = Math.max(0, s.flash - dt);
  s.level = Math.max(0, s.level - dt);
  // the square: jump from the ground only, then fall
  if (jump && s.y <= 0) s.vy = JUMP;
  if (s.y > 0 || s.vy > 0) {
    s.vy -= GRAVITY * dt; s.y += s.vy * dt;
    if (s.y <= 0) { s.y = 0; s.vy = 0; }
  }
  // the blocks scroll in from the right; each level is faster, its gaps tighter, with taller blocks from level 3 and
  // double blocks from level 4. A gap is never shorter than a jump, a landing and a beat: always fair.
  const lv = levelOf(s.score);
  s.v += (speedOf(lv) - s.v) * (1 - Math.exp(-dt * 2)); // a level-up eases the speed in (no jump in the scroll)
  const v = s.v;
  s.dist += v * dt;
  if ((s.gap -= v * dt) <= 0) {
    const tall = lv >= 3 && rnd(s) < 0.3, double = !tall && lv >= 4 && rnd(s) < 0.25;
    const w = 12 + Math.round(rnd(s) * 12), h = tall ? 36 + Math.round(rnd(s) * 10) : double ? 16 + Math.round(rnd(s) * 14) : 16 + Math.round(rnd(s) * 18);
    s.blocks.push({ x: W, w, h, passed: false });
    let span = w;
    if (double) { const w2 = 10 + Math.round(rnd(s) * 8); s.blocks.push({ x: W + w + 4, w: w2, h: 16 + Math.round(rnd(s) * 12), passed: false }); span += 4 + w2; }
    const base = (1 + rnd(s) * 0.8) * Math.max(0.6, 1 - 0.07 * (lv - 1)), fair = AIR + (span + 28) / v + 0.12;
    s.gap = Math.max(base, fair) * v;
  }
  for (const b of s.blocks) {
    b.x -= v * dt;
    // a hit (with 2 px of forgiveness): the run starts over
    if (PX + 2 < b.x + b.w && PX + SIZE - 2 > b.x && s.y + 2 < b.h) {
      Object.assign(s, { y: 0, vy: 0, blocks: [], score: 0, gap: START_GAP, flash: 0.6, level: 0, v: SPEED }); // and the "level complete" flash ends; a new run starts at level 1's speed
      return s;
    }
    if (!b.passed && b.x + b.w < PX) {
      b.passed = true;
      s.best = Math.max(s.best, ++s.score);
      if (s.score % GOAL === 0) { s.won = true; s.level = 1.4; s.cleared = s.score / GOAL; } // every GOAL blocks: "Level N complete!", and the run goes on
    }
  }
  s.blocks = s.blocks.filter((b) => b.x + b.w > 0);
  return s;
}
