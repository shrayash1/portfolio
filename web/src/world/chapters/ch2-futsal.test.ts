import { expect, it } from "vitest";
import { ballStep, CENTRE, GOAL_Z, type Ball } from "./ch2-futsal";
import { HOOP_X } from "./ch2-grounds";

const ball = (): Ball => ({ x: CENTRE[0], z: CENTRE[1], vx: 0, vz: 0, y: 0.11, vy: 0 });

it("the kick-about: walking into the ball pushes it along, running at it toward the goal scores; it stays on the court", () => {
  const b = ball(); let px = CENTRE[0], pz = CENTRE[1] + 1, goal = false;
  for (let i = 0; i < 300 && !goal; i++) { pz -= 5.5 / 60; goal = ballStep(b, 1 / 60, px, pz, 0, -5.5) === "goal"; } // a run straight at the goal
  expect(goal).toBe(true); expect(b.z).toBeLessThan(GOAL_Z);
  const s = ball(); s.vx = 40; for (let i = 0; i < 120; i++) ballStep(s, 1 / 60, 99, 99, 0, 0); // hit hard sideways: off the side line
  expect(s.x).toBeLessThan(HOOP_X + 5.1);
  const still = ball(); ballStep(still, 1 / 60, CENTRE[0] + 0.3, CENTRE[1], 0, 0); // standing next to it: no kick
  expect(still.vx).toBe(0); expect(px).toBe(CENTRE[0]);
});

it("the goal's frame and nets stand on the court", async () => {
  const { COURT } = await import("./ch2-grounds");
  const { GOAL_Z } = await import("./ch2-futsal");
  expect(GOAL_Z - 0.9).toBeGreaterThan(COURT.z0);
});
