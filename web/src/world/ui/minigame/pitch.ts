// Two small ball games in the shared mini-game frame, pure (no DOM), canvas px with y DOWN:
// - "football": 2 Player Football (Ch.3, Neo Digital), you vs the CPU, top-down: your player chases where you point
//   (drag / tap, or the arrows); touch the ball to knock it; first to 3, then the next match (the CPU is slow, reacts late and misjudges; your goal mouth is wider than theirs).
// - "pingpong": office table tennis vs a coworker (Ch.4), top-down: your bat follows your finger / the arrows along the
//   near end; where the ball meets the bat sets its angle; first to 7, then the next match.
export const W = 320, H = 180;
export type Kind = "football" | "pingpong";
export interface Body { x: number; y: number; vx: number; vy: number }
export interface Match {
  kind: Kind; ball: Body; me: Body; cpu: Body; target: { x: number; y: number }; look: { x: number; y: number; t: number }; // look: where the CPU last saw the ball (it re-looks every 0.4 s, with an error)
  you: number; them: number; to: number; serve: number; // serve: the pause before play restarts
  msg: string; msgT: number; over: number; won: boolean; wins: number; seed: number;
}
export const GOAL_Y0 = 60, GOAL_Y1 = 120, GOAL_R0 = 38, GOAL_R1 = 142, // their goal mouth is wider: yours to score in
   PR = 9, BR = 5, BAT = 22; // the goal mouth (football); player and ball radius; half a bat
const rnd = (m: Match) => (m.seed = (m.seed * 16807) % 2147483647) / 2147483647;

export function create(kind: Kind, seed = 5): Match {
  const m: Match = { kind, ball: { x: W / 2, y: H / 2, vx: 0, vy: 0 }, me: { x: 0, y: 0, vx: 0, vy: 0 }, cpu: { x: 0, y: 0, vx: 0, vy: 0 }, target: { x: 0, y: 0 }, look: { x: W / 2, y: H / 2, t: 0 }, you: 0, them: 0, to: kind === "football" ? 3 : 7, serve: 1, msg: "", msgT: 0, over: 0, won: false, wins: 0, seed };
  kickoff(m, 1); return m;
}
function kickoff(m: Match, toward: 1 | -1) {
  if (m.kind === "football") { Object.assign(m.me, { x: 70, y: H / 2, vx: 0, vy: 0 }); Object.assign(m.cpu, { x: W - 70, y: H / 2, vx: 0, vy: 0 }); Object.assign(m.ball, { x: W / 2, y: H / 2, vx: 0, vy: 0 }); }
  else { Object.assign(m.me, { x: W / 2, y: H - 14, vx: 0, vy: 0 }); Object.assign(m.cpu, { x: W / 2, y: 28, vx: 0, vy: 0 }); /* (below the score line) */ Object.assign(m.ball, { x: W / 2, y: H / 2, vx: (rnd(m) - 0.5) * 60, vy: 110 * toward }); }
  m.target = { x: m.me.x, y: m.me.y }; m.look = { x: W / 2, y: H / 2, t: 0.4 }; m.serve = 1;
}
/** Where you point (canvas px): your player runs there (football) / your bat slides there (ping-pong). */
export function aim(m: Match, x: number, y: number) { m.target = { x, y }; }

function point(m: Match, mine: boolean) {
  if (mine) m.you++; else m.them++;
  m.msg = m.kind === "football" ? (mine ? "GOAL!" : "THEY SCORE") : mine ? "YOUR POINT" : "THEIR POINT"; m.msgT = 1;
  if (m.you >= m.to || m.them >= m.to) { m.over = 3; m.msg = m.you > m.them ? `YOU WIN ${m.you}-${m.them}!` : `THEY WIN ${m.them}-${m.you}`; m.msgT = 3; if (m.you > m.them) { m.won = true; m.wins++; } return; }
  kickoff(m, mine ? -1 : 1);
}

export function step(m: Match, dt: number): Match {
  dt = Math.min(dt, 0.05); m.msgT = Math.max(0, m.msgT - dt);
  if (m.over > 0) { if ((m.over -= dt) <= 0) { const n = create(m.kind, m.seed); n.wins = m.wins; n.won = m.won; Object.assign(m, n); } return m; }
  if (m.serve > 0) { m.serve -= dt; return m; }
  const b = m.ball;
  if (m.kind === "football") {
    const move = (p: Body, tx: number, ty: number, top: number) => { const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy); const v = d > 2 ? Math.min(top, d * 6) : 0; p.vx = d ? (dx / d) * v : 0; p.vy = d ? (dy / d) * v : 0; p.x = Math.max(PR, Math.min(W - PR, p.x + p.vx * dt)); p.y = Math.max(PR, Math.min(H - PR, p.y + p.vy * dt)); };
    move(m.me, m.target.x, m.target.y, 150);
    if ((m.look.t -= dt) <= 0) m.look = { x: b.x + (rnd(m) - 0.5) * 50, y: b.y + (rnd(m) - 0.5) * 70, t: 0.4 }; // late and sloppy: it sees the ball 0.4 s ago, a little off
    const lb = m.look, behind = lb.x + 14; move(m.cpu, lb.x > m.cpu.x - 4 ? behind : lb.x + 6, lb.y + (lb.x > m.cpu.x - 4 ? (lb.y < H / 2 ? -14 : 14) : 0), 58); // goal-side of where it thinks the ball is, pushing it left
    for (const p of [m.me, m.cpu]) { const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy); if (d < PR + BR && d > 0) { const nx = dx / d, ny = dy / d, sp = Math.max(70, Math.hypot(p.vx, p.vy) * 1.6); b.vx = nx * sp + p.vx * 0.3; b.vy = ny * sp + p.vy * 0.3; b.x = p.x + nx * (PR + BR); b.y = p.y + ny * (PR + BR); } }
    b.x += b.vx * dt; b.y += b.vy * dt; const f = Math.exp(-dt * 0.9); b.vx *= f; b.vy *= f;
    if (b.y < BR) { b.y = BR; b.vy = Math.abs(b.vy); } if (b.y > H - BR) { b.y = H - BR; b.vy = -Math.abs(b.vy); }
    const mouth = b.y > GOAL_Y0 && b.y < GOAL_Y1; // (yours, on the left)
    if (b.x < BR) { if (mouth) return point(m, false), m; b.x = BR; b.vx = Math.abs(b.vx); }
    if (b.x > W - BR) { if (b.y > GOAL_R0 && b.y < GOAL_R1) return point(m, true), m; b.x = W - BR; b.vx = -Math.abs(b.vx); }
    return m;
  }
  // ping-pong: the bats slide along their ends
  m.me.x += Math.max(-260 * dt, Math.min(260 * dt, m.target.x - m.me.x));
  const err = Math.sin(m.you * 1.7 + m.them * 0.9) * 14; // the coworker misjudges a little, more as the rally gets long
  m.cpu.x += Math.max(-150 * dt, Math.min(150 * dt, b.x + err - m.cpu.x));
  b.x += b.vx * dt; b.y += b.vy * dt;
  if (b.x < BR || b.x > W - BR) { b.x = Math.max(BR, Math.min(W - BR, b.x)); b.vx = -b.vx; }
  const hit = (bat: Body, dir: 1 | -1) => { const off = (b.x - bat.x) / BAT; if (Math.abs(off) <= 1.15) { b.vy = Math.min(260, Math.abs(b.vy) * 1.06) * dir; b.vx = off * 150; b.y = bat.y + dir * (BR + 3); return true; } return false; };
  if (b.vy > 0 && b.y >= m.me.y - BR - 3) { if (!hit(m.me, -1) && b.y > H) point(m, false); }
  else if (b.vy < 0 && b.y <= m.cpu.y + BR + 3) { if (!hit(m.cpu, 1) && b.y < 0) point(m, true); }
  return m;
}
