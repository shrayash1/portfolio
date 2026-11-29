import { describe, expect, it } from "vitest";
import { create, step, shoot, launch, preview, hoopAt, levelOf, G, GOAL, HAND, K, VMAX, RIM, BALL_R, type Hoops } from "./hoops";

const tick = (s: Hoops, secs: number) => { for (let t = 0; t < secs; t += 1 / 60) step(s, 1 / 60); return s; };
const settle = (s: Hoops) => { for (let i = 0; i < 600 && s.ball; i++) step(s, 1 / 60); return s; };

/** The pull (release minus press, in canvas px) that throws the ball through the rim centre, launched at `deg`;
 *  it leads a sliding hoop by predicting where it will be when the ball gets there. */
function aim(s: Hoops, deg = 58) {
  const th = (deg * Math.PI) / 180;
  let target = hoopAt(levelOf(s.score), s.t), v = 0;
  for (let k = 0; k < 6; k++) {
    const dx = target.x - HAND.x, dy = target.y - HAND.y;
    v = Math.sqrt((G * dx * dx) / (2 * Math.cos(th) ** 2 * (dx * Math.tan(th) - dy)));
    target = hoopAt(levelOf(s.score), s.t + dx / (v * Math.cos(th)));
  }
  return { px: -(v * Math.cos(th)) / K, py: (v * Math.sin(th)) / K };
}

describe("free throws", () => {
  it("a drag back and down throws up and forward; the speed is capped", () => {
    const v = launch(-40, 30);
    expect(v.vx).toBeCloseTo(40 * K);
    expect(v.vy).toBeCloseTo(30 * K);
    const fast = launch(-1000, 1000);
    expect(Math.hypot(fast.vx, fast.vy)).toBeCloseTo(VMAX);
  });

  it("the ball flies under gravity, one ball at a time", () => {
    const s = create();
    expect(shoot(s, -30, 30)).toBe(true);
    expect(shoot(s, -30, 30)).toBe(false); // still in the air
    const vy0 = s.ball!.vy;
    step(s, 0.05);
    expect(s.ball!.vy).toBeCloseTo(vy0 - G * 0.05);
    expect(s.ball!.x).toBeGreaterThan(HAND.x);
  });

  it("a tiny drag is not a throw", () => {
    const s = create();
    expect(shoot(s, -1, 1)).toBe(false);
    expect(s.ball).toBeNull();
  });

  it("the aiming arc is only a short window of the throw, not the whole path", () => {
    const pts = preview(-40, 40);
    expect(pts.length).toBeGreaterThan(3);
    const last = pts[pts.length - 1], hoop = hoopAt(1, 0);
    expect(last.x).toBeLessThan(HAND.x + (hoop.x - HAND.x) * 0.6); // you judge the rest
    expect(pts[0]).toEqual({ x: HAND.x, y: HAND.y });
  });

  it("a well aimed throw drops through the rim: a basket, and the next ball is in the hand", () => {
    const s = create();
    const { px, py } = aim(s);
    shoot(s, px, py);
    let swish = 0;
    for (let i = 0; i < 600 && s.ball; i++) { step(s, 1 / 60); swish = Math.max(swish, s.swish); }
    expect(swish).toBeGreaterThan(0); // "Swish!" as it drops through
    expect(s.score).toBe(1);
    expect(s.best).toBe(1);
    expect(s.ball).toBeNull();
  });

  it("a weak throw misses: the streak starts again, the best stays", () => {
    const s = create();
    s.score = 3; s.best = 3;
    shoot(s, -10, 10);
    settle(s);
    expect(s.score).toBe(0);
    expect(s.best).toBe(3);
    expect(s.miss).toBeGreaterThan(0);
  });

  it("a flat hard throw bounces off the backboard, it does not pass through it", () => {
    const s = create();
    shoot(s, -160, 80);
    const h = hoopAt(1, 0);
    let maxX = 0;
    for (let i = 0; i < 400 && s.ball; i++) { step(s, 1 / 60); maxX = Math.max(maxX, s.ball?.x ?? 0); }
    expect(maxX).toBeLessThan(h.x + RIM + 3 + BALL_R + 1);
  });

  it("every 5 in a row is a level: the flash, and the hoop moves further and higher", () => {
    const s = create();
    const h1 = hoopAt(1, 0);
    s.score = GOAL - 1;
    const { px, py } = aim(s);
    shoot(s, px, py); settle(s);
    expect(s.score).toBe(GOAL);
    expect(s.won).toBe(true);
    expect(s.cleared).toBe(1);
    expect(s.level).toBeGreaterThan(0);
    const h2 = hoopAt(levelOf(s.score), 0);
    expect(h2.x).toBeGreaterThan(h1.x);
    expect(h2.y).toBeGreaterThan(h1.y);
    tick(s, 2);
    expect(s.level).toBe(0); // the flash fades; the game goes on
  });

  it("from level 3 the hoop slides; it stays on screen at every level", () => {
    expect(hoopAt(2, 0).x).toBe(hoopAt(2, 1.3).x);
    expect(hoopAt(3, 0).x).not.toBe(hoopAt(3, 1.3).x);
    for (let lv = 1; lv <= 20; lv++) for (let t = 0; t < 10; t += 0.25) {
      const h = hoopAt(lv, t);
      expect(h.x + RIM + 8).toBeLessThan(320);
      expect(h.y).toBeLessThan(150);
    }
  });

  it("a player who aims well clears levels 1-6 without a miss: it is always fair, and it never ends", () => {
    const s = create();
    for (let shot = 0; shot < 32; shot++) {
      const { px, py } = aim(s);
      expect(shoot(s, px, py)).toBe(true);
      settle(s);
      expect(s.score, `shot ${shot} at level ${levelOf(shot)}`).toBe(shot + 1);
    }
    expect(levelOf(s.score)).toBe(7);
    expect(s.best).toBe(32);
  });
});
