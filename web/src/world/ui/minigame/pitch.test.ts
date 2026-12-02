import { expect, it } from "vitest";
import * as pitch from "./pitch";
import * as pick from "./pick";

const run = <T,>(f: (s: T, dt: number) => T, s: T, secs: number) => { for (let t = 0; t < secs; t += 1 / 60) f(s, 1 / 60); return s; };

it("football: run the ball into their goal scores; first to 3 wins, then a new match (wins kept)", () => {
  const m = pitch.create("football");
  run(pitch.step, m, 1.1); // the kick-off pause
  m.cpu.x = -999; // (out of the way for this test)
  let goals = 0;
  for (let i = 0; i < 2000 && goals < 1; i++) { pitch.aim(m, m.ball.x + 4, m.ball.y); m.cpu.x = -999; m.cpu.y = -999; pitch.step(m, 1 / 60); goals = m.you; }
  expect(m.you).toBe(1);
  m.you = 2; m.ball.x = pitch.W - 6; m.ball.y = 90; m.ball.vx = 200; m.serve = 0; pitch.step(m, 1 / 60);
  expect(m.over).toBeGreaterThan(0); expect(m.won).toBe(true);
  run(pitch.step, m, 3.1); expect(m.you).toBe(0); expect(m.wins).toBe(1);
});

it("football: easy CPU, wide goal for you: a shot at y 45 scores on the right, the same on the left bounces", () => {
  const m = pitch.create("football"); run(pitch.step, m, 1.1);
  m.cpu.x = -999; m.ball.x = pitch.W - 8; m.ball.y = 45; m.ball.vx = 200; m.ball.vy = 0; pitch.step(m, 1 / 30); expect(m.you).toBe(1);
  const n = pitch.create("football"); run(pitch.step, n, 1.1);
  n.ball.x = 8; n.ball.y = 45; n.ball.vx = -200; n.ball.vy = 0; n.cpu.x = -999; pitch.step(n, 1 / 30); expect(n.them).toBe(0);
});

it("ping-pong: your bat returns the ball; a miss is their point", () => {
  const m = pitch.create("pingpong");
  run(pitch.step, m, 1.05);
  m.ball.vy = 120; m.ball.vx = 0; m.ball.x = m.me.x; m.ball.y = pitch.H - 40;
  pitch.aim(m, m.me.x, 0); run(pitch.step, m, 0.4);
  expect(m.ball.vy).toBeLessThan(0); expect(m.them).toBe(0);
  m.ball.vy = 150; m.ball.vx = 0; m.ball.y = pitch.H - 40; m.ball.x = 20; pitch.aim(m, pitch.W - 20, 0); run(pitch.step, m, 0.6);
  expect(m.them).toBe(1);
});

it("pick: the right leaf counts, a wrong one resets the streak; five right is a level", () => {
  const p = pick.create("frog");
  for (let k = 0; k < 5; k++) { expect(pick.choose(p, p.options.findIndex((o) => o.right))).toBe(true); run(pick.step, p, 0.5); }
  expect(p.won).toBe(true); expect(p.cleared).toBe(1);
  pick.choose(p, p.options.findIndex((o) => !o.right)); expect(p.score).toBe(0);
  const s = pick.create("shapes");
  const right = s.options.findIndex((o) => o.right); expect(pick.optionAt(s, s.options[right].x, s.options[right].y)).toBe(right);
  expect(pick.choose(s, right)).toBe(true); expect(s.ask).toMatch(/FIND THE/);
});
