import { describe, expect, it } from "vitest";
import { create, step, frame, GOAL, GRAVITY, JUMP, PX, SIZE } from "./jumper";

const run = (s: ReturnType<typeof create>, secs: number, jump = (_: ReturnType<typeof create>) => false) => {
  for (let t = 0; t < secs; t += 1 / 60) step(s, 1 / 60, jump(s));
  return s;
};

describe("the square that jumps", () => {
  it("jumps only from the ground and lands again", () => {
    const s = create(1);
    step(s, 1 / 60, true);
    expect(s.vy).toBeCloseTo(JUMP - GRAVITY / 60); // launched, with this frame's gravity already applied
    expect(s.y).toBeGreaterThan(0);
    run(s, 0.2);
    const vy = s.vy;
    step(s, 1 / 60, true); // no double jump
    expect(s.vy).toBeLessThan(vy);
    expect(s.y).toBeGreaterThan(30);
    run(s, 1);
    expect(s.y).toBe(0);
    expect(s.vy).toBe(0);
  });

  it("a hit restarts the run: score back to 0, blocks gone", () => {
    const s = create(1);
    s.score = 3;
    s.blocks.push({ x: PX + 2, w: 16, h: 24, passed: false });
    step(s, 1 / 60, false);
    expect(s.score).toBe(0);
    expect(s.blocks).toHaveLength(0);
    expect(s.flash).toBeGreaterThan(0);
  });

  it("scores a block once it is behind the square", () => {
    const s = create(1);
    s.y = 200; // well above it
    s.blocks.push({ x: PX - 17, w: 16, h: 24, passed: false });
    step(s, 1 / 60, false);
    expect(s.score).toBe(1);
    step(s, 1 / 60, false);
    expect(s.score).toBe(1);
  });

  const bot = (q: ReturnType<typeof create>) => q.blocks.some((b) => b.x - (PX + SIZE) > 0 && b.x - (PX + SIZE) < 20);

  it(`reaching ${GOAL} wins and flashes "level complete", but the run goes on and keeps scoring`, () => {
    const s = create(7);
    for (let t = 0; t < 60 && s.score < GOAL; t += 1 / 60) step(s, 1 / 60, bot(s));
    expect(s.won).toBe(true);
    expect(s.score).toBe(GOAL);
    expect(s.level).toBeGreaterThan(0); // the flash
    run(s, 40, bot);
    expect(s.score).toBeGreaterThan(GOAL);
    expect(s.level).toBe(0); // the flash is brief
  });

  it("tracks the best score; a later hit resets the score but not the win or the best", () => {
    const s = create(7);
    run(s, 40, bot);
    const best = s.best;
    expect(best).toBeGreaterThanOrEqual(GOAL);
    expect(best).toBe(Math.max(best, s.score));
    s.blocks.push({ x: PX + 2, w: 16, h: 24, passed: false });
    s.y = 0; s.vy = 0;
    step(s, 1 / 60, false);
    expect(s.score).toBe(0);
    expect(s.won).toBe(true);
    expect(s.best).toBe(best);
  });

  it("never wins if you never jump", () => {
    expect(run(create(3), 30).won).toBe(false);
  });
});

describe("the overlay's frame clock", () => {
  it("freezes while the page is hidden or the game is paused, and resumes without a jump in time", () => {
    const s = create(1);
    let last = frame(s, 0, 0, false, false);
    last = frame(s, last, 16, false, false);
    const t = s.t;
    for (let now = 32; now < 5000; now += 16) last = frame(s, last, now, true, true); // paused: a jump press is ignored too
    expect(s.t).toBe(t);
    expect(s.vy).toBe(0);
    frame(s, last, last + 16, false, false);
    expect(s.t).toBeCloseTo(t + 0.016);
  });
});
