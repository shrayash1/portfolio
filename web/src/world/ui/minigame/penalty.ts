// The campus futsal court's penalty shoot-out vs your classmates: a pure simulation (no DOM), drawn by MiniGame.tsx.
// Canvas px, y DOWN (the screen). Five kicks each, taken in turns (then sudden death): on yours, tap where to shoot (or
// move the aim with the arrows, Space shoots) and the keeper guesses a side; on theirs, dive (tap a third of the
// screen, or ←/↑/→) before the ball gets there. A shoot-out ends with a result; the next one starts by itself.
export const W = 320, H = 180;
export const GOAL = { x0: 72, x1: 248, y0: 42, y1: 138 }; // the goal mouth on screen
export const SPOT = { x: 160, y: 168 }; // the ball on the spot
export const FLIGHT = 0.5, WINDUP = 0.9, REACH = 34, KICKS = 5;

export type Side = -1 | 0 | 1;
export interface Ball { x0: number; y0: number; tx: number; ty: number; t: number }
export interface Shootout {
  turn: "you" | "them"; you: number; them: number; kicksYou: number; kicksThem: number;
  ball: Ball | null; dive: Side | null; keeperX: number; // the keeper (theirs or you): where it dives
  wait: number; // their run-up, then the pause after a kick
  msg: string; msgT: number; over: boolean; won: boolean; wins: number; aim: { x: number; y: number }; seed: number;
}

const rnd = (s: Shootout) => (s.seed = (s.seed * 16807) % 2147483647) / 2147483647;
export const create = (seed = 7): Shootout => ({ turn: "you", you: 0, them: 0, kicksYou: 0, kicksThem: 0, ball: null, dive: null, keeperX: SPOT.x, wait: 0, msg: "YOUR KICK: TAP WHERE TO SHOOT", msgT: 99, over: false, won: false, wins: 0, aim: { x: SPOT.x, y: 70 }, seed });
export const zoneOf = (x: number): Side => (x < 130 ? -1 : x > 190 ? 1 : 0);
const inGoal = (x: number, y: number) => x > GOAL.x0 + 3 && x < GOAL.x1 - 3 && y > GOAL.y0 + 3 && y < GOAL.y1;

/** You shoot at (x, y) (screen px), if it's your turn and no ball is moving. The keeper picks a side as you kick. */
export function shoot(s: Shootout, x: number, y: number): boolean {
  if (s.over || s.turn !== "you" || s.ball || s.wait > 0) return false;
  s.ball = { x0: SPOT.x, y0: SPOT.y, tx: x, ty: y, t: 0 };
  s.dive = ([-1, 0, 1] as Side[])[Math.floor(rnd(s) * 3)]; s.msgT = 0;
  return true;
}
/** You dive (their kick), once per kick, before the ball arrives. */
export function dive(s: Shootout, side: Side): boolean {
  if (s.over || s.turn !== "them" || s.dive !== null || (s.ball && s.ball.t >= FLIGHT)) return false;
  s.dive = side; return true;
}

/** Whether a kick at (x, y) beats a keeper diving to `side`: in the goal, and out of the keeper's reach (the top corners always). */
export function scores(x: number, y: number, side: Side): boolean {
  if (!inGoal(x, y)) return false;
  const kx = SPOT.x + side * 64, ky = side ? 100 : 92;
  const corner = y < GOAL.y0 + 22 && (x < GOAL.x0 + 28 || x > GOAL.x1 - 28);
  return corner || Math.hypot(x - kx, (y - ky) * 0.7) > REACH;
}

function decided(s: Shootout): "you" | "them" | null {
  if (s.kicksYou <= KICKS && s.kicksThem <= KICKS && !(s.kicksYou === KICKS && s.kicksThem === KICKS)) { // the five each: out of reach?
    if (s.you > s.them + KICKS - s.kicksThem) return "you";
    if (s.them > s.you + KICKS - s.kicksYou) return "them";
    return null;
  }
  return s.kicksYou === s.kicksThem && s.you !== s.them ? (s.you > s.them ? "you" : "them") : null; // level after five: sudden death, a pair at a time
}

export function step(s: Shootout, dt: number): Shootout {
  dt = Math.min(dt, 0.05); s.msgT = Math.max(0, s.msgT - dt);
  if (s.over) { if ((s.wait -= dt) <= 0) { const n = create(s.seed); n.wins = s.wins; n.won = s.won; Object.assign(s, n); } return s; } // the next shoot-out
  if (s.wait > 0) { // their run-up (then they kick), or the pause after a kick
    s.wait -= dt;
    if (s.wait <= 0 && s.turn === "them" && !s.ball) {
      const miss = rnd(s) < 0.12, x = GOAL.x0 + 12 + rnd(s) * (GOAL.x1 - GOAL.x0 - 24), y = miss ? GOAL.y0 - 8 : GOAL.y0 + 10 + rnd(s) * (GOAL.y1 - GOAL.y0 - 20);
      s.ball = { x0: SPOT.x, y0: SPOT.y, tx: x, ty: y, t: 0 };
    }
    return s;
  }
  const b = s.ball; if (!b) return s;
  b.t += dt;
  if (s.dive !== null) s.keeperX += (SPOT.x + s.dive * 64 - s.keeperX) * (1 - Math.exp(-dt * 12));
  if (b.t < FLIGHT) return s;
  const goal = scores(b.tx, b.ty, s.dive ?? 0);
  if (s.turn === "you") { s.kicksYou++; if (goal) s.you++; s.msg = goal ? "GOAL!" : inGoal(b.tx, b.ty) ? "SAVED!" : "MISSED!"; }
  else { s.kicksThem++; if (goal) s.them++; s.msg = goal ? "THEY SCORE" : inGoal(b.tx, b.ty) ? "YOU SAVED IT!" : "THEY MISSED!"; }
  s.msgT = 1.2; s.ball = null; s.dive = null; s.keeperX = SPOT.x;
  const end = decided(s);
  if (end) { s.over = true; s.wait = 3; s.msg = end === "you" ? `YOU WIN ${s.you}-${s.them}!` : `THEY WIN ${s.them}-${s.you}`; s.msgT = 3; if (end === "you") { s.won = true; s.wins++; } return s; }
  s.turn = s.turn === "you" ? "them" : "you"; s.wait = s.turn === "them" ? 1.2 + WINDUP : 1.2;
  if (s.turn === "them") s.msg = s.msg + " · NOW DIVE: TAP A SIDE";
  return s;
}
