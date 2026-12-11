import { describe, it, expect } from "vitest";
import { avoidPlayer, newAvoid, BUMP_COOLDOWN } from "./npc-avoid";

const run = (st = newAvoid(), px = 0, pz = -1.2, o = {}, n = 60) => { let r = { slow: 1, bump: false }; for (let i = 0; i < n; i++) r = avoidPlayer(st, 0, 0, 0, -1, px, pz, 1 / 30, o); return { st, r }; };

describe("npc-avoid", () => {
  it("slows and sidesteps away from a player standing ahead", () => {
    const { st, r } = run(newAvoid(), 0, -0.9, {}, 1);
    expect(r.slow).toBeLessThan(1);
    run(st, 0, -0.9);
    expect(Math.abs(st.ox)).toBeGreaterThan(0.5); // off the line (heading -z: the lateral axis is x)
  });
  it("picks the side with room: a wall to the right sends it left", () => {
    const { st } = run(newAvoid(), 0, -1.2, { walkable: (x: number) => x < 0.3 });
    expect(st.ox).toBeLessThan(0);
  });
  it("pushes a body out of an overlap, never through a wall", () => {
    const a = newAvoid(); avoidPlayer(a, 0, 0, 0, -1, 0.3, 0, 0.01);
    expect(Math.hypot(0.3 - a.ox, a.oz)).toBeGreaterThanOrEqual(0.84);
    const w = newAvoid(); avoidPlayer(w, 0, 0, 0, -1, 0.3, 0, 0.01, { walkable: () => false });
    expect(w.ox).toBe(0);
  });
  it("bump fires once per cooldown", () => {
    const st = newAvoid(), o = { still: true };
    expect(avoidPlayer(st, 0, 0, 0, -1, 0.2, 0, 0.01, o).bump).toBe(true);
    expect(avoidPlayer(st, 0, 0, 0, -1, 0.2, 0, 0.01, o).bump).toBe(false);
    expect(avoidPlayer(st, 0, 0, 0, -1, 0.2, 0, BUMP_COOLDOWN + 0.1, o).bump).toBe(true);
  });
  it("a reaction (busy) wins: nothing moves, no bump", () => {
    const st = newAvoid(), r = avoidPlayer(st, 0, 0, 0, -1, 0.2, 0, 0.1, { busy: true });
    expect(r).toEqual({ slow: 1, bump: false }); expect(st.ox).toBe(0);
  });
  it("a stationary NPC never moves, only reports the bump", () => {
    const { st } = run(newAvoid(), 0.2, 0, { still: true });
    expect(st.ox).toBe(0); expect(st.oz).toBe(0);
    expect(avoidPlayer(newAvoid(), 0, 0, 0, -1, 0.2, 0, 0.1, { still: true }).bump).toBe(true);
  });
});
