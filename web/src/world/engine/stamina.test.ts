import { expect, it } from "vitest";
import { Stamina, SPRINT_FOR, RECOVER_AT } from "./stamina";

const run = (s: Stamina, secs: number, r: boolean, moving = true, drain = 1) => { let ran = 0; for (let t = 0; t < secs; t += 0.05) if (s.step(0.05, r, moving, drain)) ran += 0.05; return ran; };
const sprint = (s: Stamina, drain = 1) => { let ran = 0; while (!s.tired && ran < 30) { s.step(0.05, true, true, drain); ran += 0.05; } return ran; }; // one sprint, full to empty

it("a sprint lasts ~20 s from full; empty, you're tired: no running until it's back over 30 %, a slower walk meanwhile", () => {
  const s = new Stamina();
  const ran = sprint(s);
  expect(ran).toBeGreaterThan(SPRINT_FOR - 0.2); expect(ran).toBeLessThan(SPRINT_FOR + 0.2);
  expect(s.tired).toBe(true); expect(s.speed(false)).toBeLessThan(1);
  expect(s.step(0.05, true, true)).toBe(false); // Shift held: still no run
  run(s, 1.5, false); expect(s.tired).toBe(true); // the pause, then refilling...
  run(s, 1.1, false); expect(s.v).toBeGreaterThanOrEqual(RECOVER_AT - 0.05);
  run(s, 0.2, false); expect(s.tired).toBe(false); expect(s.step(0.05, true, true)).toBe(true); // running again
});

it("standing refills it in ~4 s (after a short pause); standing still with Shift held doesn't drain it; altitude drains it faster", () => {
  const s = new Stamina(); run(s, 3, true); const half = s.v;
  run(s, 3, true, false); expect(s.v).toBeGreaterThan(half); // Shift, not moving: refilling
  run(s, 5, false); expect(s.v).toBe(1);
  const hi = new Stamina(); expect(sprint(hi, 1.6)).toBeLessThan(SPRINT_FOR / 1.5);
});
