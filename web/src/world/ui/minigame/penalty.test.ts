import { expect, it } from "vitest";
import { create, step, shoot, dive, scores, GOAL, SPOT, FLIGHT } from "./penalty";
import * as boat from "./boat";

const run = (s: ReturnType<typeof create>, secs: number) => { for (let t = 0; t < secs; t += 1 / 60) step(s, 1 / 60); return s; };

it("penalties: a top corner always scores, a kick at the keeper's dive is saved, wide misses", () => {
  expect(scores(GOAL.x0 + 10, GOAL.y0 + 8, -1)).toBe(true);
  expect(scores(SPOT.x - 64, 100, -1)).toBe(false);
  expect(scores(SPOT.x - 64, 100, 1)).toBe(true);
  expect(scores(GOAL.x0 - 20, 100, 0)).toBe(false);
});

it("a shoot-out: turns alternate, you dive on theirs, five each decides it (or sudden death), and the next one starts", () => {
  const s = create(3);
  expect(shoot(s, GOAL.x0 + 10, GOAL.y0 + 8)).toBe(true); // a top corner
  expect(shoot(s, 160, 90)).toBe(false); // one ball at a time
  run(s, FLIGHT + 0.05);
  expect(s.you).toBe(1); expect(s.turn).toBe("them");
  let guard = 0;
  while (!s.over && guard++ < 40) {
    if (s.turn === "you") { run(s, 1.3); shoot(s, GOAL.x0 + 10, GOAL.y0 + 8); run(s, FLIGHT + 0.05); }
    else { run(s, 2.2); dive(s, 0); run(s, FLIGHT + 0.05); }
  }
  expect(s.over).toBe(true); expect(s.won).toBe(true); expect(s.wins).toBe(1); // every kick in the top corner wins it
  run(s, 3.1);
  expect(s.over).toBe(false); expect(s.you).toBe(0); expect(s.wins).toBe(1); // a new shoot-out; the wins kept
});

it("rowing: alternating oars goes straight and far, one oar only goes round; the island counts a trip and starts again", () => {
  const a = boat.create(), b = boat.create();
  for (let i = 0; i < 20; i++) { boat.stroke(a, i % 2 ? "r" : "l"); boat.stroke(b, "l"); for (let k = 0; k < 24; k++) { boat.step(a, 1 / 60); boat.step(b, 1 / 60); } }
  expect(boat.START.y - a.boat.y).toBeGreaterThan(boat.START.y - b.boat.y);
  const s = boat.create(); s.boat.x = boat.ISLAND.x; s.boat.y = boat.ISLAND.y + boat.ISLAND.r + 10; s.boat.a = 0; s.boat.v = 30;
  for (let k = 0; k < 60; k++) boat.step(s, 1 / 60);
  expect(s.trips).toBe(1); expect(s.won).toBe(true);
  for (let k = 0; k < 200; k++) boat.step(s, 1 / 60);
  expect(s.boat.y).toBeGreaterThan(140); expect(s.trips).toBe(1); // back at the boat hire
});
