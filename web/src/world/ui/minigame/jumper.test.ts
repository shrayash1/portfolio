import { describe, expect, it } from "vitest";
import { create, step, frame, GOAL, GRAVITY, JUMP, PX, SIZE, SPEED, levelOf, speedOf, type Jumper } from "./jumper";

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
    run(s, 1.5); // no new level in a second and a half without jumping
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

describe("levels", () => {
  // a timing bot: jumps so it is just above the next obstacle (a block, or a double) as it arrives
  const smart = (s: Jumper) => {
    const v = s.v, ahead = s.blocks.filter((b) => b.x + b.w > PX + 2).sort((a, b) => a.x - b.x);
    if (!ahead.length) return false;
    const first = ahead[0], group = ahead.filter((b) => b.x - first.x < 40), h = Math.max(...group.map((b) => b.h)) + 3;
    const t1 = (JUMP - Math.sqrt(JUMP * JUMP - 2 * GRAVITY * h)) / GRAVITY; // time to climb above h
    return first.x - (PX + SIZE - 2) <= v * t1 + 3;
  };

  it("every 5 cleared is a level: 'Level N complete!' at 5, 10, 15 …; the HUD level counts up", () => {
    expect([0, 4, 5, 9, 10, 15].map(levelOf)).toEqual([1, 1, 2, 2, 3, 4]);
    const s = create(3);
    const seen: number[] = [];
    for (let t = 0; t < 200 && s.score < 15; t += 1 / 60) { const before = s.cleared; step(s, 1 / 60, smart(s)); if (s.cleared !== before) { seen.push(s.cleared); expect(s.level).toBeGreaterThan(0); } }
    expect(seen).toEqual([1, 2, 3]);
  });

  it("difficulty ramps: faster each level (capped), tighter gaps, taller blocks from level 3, doubles from level 4", () => {
    for (let l = 2; l <= 6; l++) expect(speedOf(l)).toBeGreaterThan(speedOf(l - 1));
    expect(speedOf(1)).toBe(SPEED);
    expect(speedOf(30)).toBeLessThanOrEqual(SPEED * 1.7);
    const spawns = (lv: number) => { // a frozen-level run: the blocks it would make
      const s = create(9); s.score = (lv - 1) * GOAL; s.y = 1e6; // up out of reach: nothing hits
      const out: { t: number; h: number; x: number }[] = [];
      for (let t = 0; t < 60; t += 1 / 60) { const n = s.blocks.length; s.y = 1e6; s.vy = 0; step(s, 1 / 60, false); s.score = (lv - 1) * GOAL; if (s.blocks.length > n) for (const b of s.blocks.slice(n)) out.push({ t, h: b.h, x: b.x }); }
      return out;
    };
    const gapT = (bs: { t: number }[]) => { const ts = [...new Set(bs.map((b) => +b.t.toFixed(3)))]; return (ts[ts.length - 1] - ts[0]) / (ts.length - 1); };
    const l1 = spawns(1), l3 = spawns(3), l4 = spawns(4), l6 = spawns(6);
    expect(gapT(l6)).toBeLessThan(gapT(l1));
    expect(Math.max(...l1.map((b) => b.h))).toBeLessThanOrEqual(34);
    expect(Math.max(...l3.map((b) => b.h))).toBeGreaterThan(34);
    const doubles = (bs: { t: number }[]) => bs.length - new Set(bs.map((b) => b.t.toFixed(3))).size;
    expect(doubles(l1) + doubles(l3)).toBe(0);
    expect(doubles(l4)).toBeGreaterThan(0);
  });

  it("stays fair: a timing bot clears levels 1-6 on several seeds", () => {
    for (const seed of [1, 2, 3, 7, 11, 42]) {
      const s = create(seed);
      for (let t = 0; t < 400 && s.score < 6 * GOAL; t += 1 / 60) step(s, 1 / 60, smart(s));
      expect(s.score, `seed ${seed}`).toBeGreaterThanOrEqual(6 * GOAL);
      expect(s.won).toBe(true);
    }
  });
});

describe("jumper polish", () => {
  it("a hit ends the 'level complete' flash", () => {
    const s = create(1);
    s.level = 1.2; s.cleared = 1;
    s.blocks.push({ x: PX + 2, w: 16, h: 24, passed: false });
    step(s, 1 / 60, false);
    expect(s.level).toBe(0);
  });

  it("a level-up eases the speed in: no jump in the scroll from one frame to the next", () => {
    const s = create(1);
    s.y = 1e6; s.score = GOAL - 1;
    s.blocks.push({ x: PX - 17, w: 16, h: 24, passed: false });
    step(s, 1 / 60, false); // the 5th block: level 2
    expect(levelOf(s.score)).toBe(2);
    const d0 = s.dist; step(s, 1 / 60, false); const d1 = s.dist; step(s, 1 / 60, false); const d2 = s.dist;
    expect(Math.abs((d2 - d1) - (d1 - d0))).toBeLessThan(0.05); // smooth from frame to frame
    expect(s.v).toBeLessThan(speedOf(2)); // still easing up
    for (let t = 0; t < 4; t += 1 / 60) { s.y = 1e6; step(s, 1 / 60, false); }
    expect(s.v).toBeCloseTo(speedOf(2), 1);
  });
});

it("a hit at level 2+ starts the new run at level 1's speed", () => {
  const s = create(1);
  s.score = 2 * GOAL; s.v = speedOf(3);
  s.blocks.push({ x: PX + 2, w: 16, h: 24, passed: false });
  step(s, 1 / 60, false);
  expect(s.score).toBe(0);
  expect(s.v).toBeCloseTo(SPEED, 0);
});
