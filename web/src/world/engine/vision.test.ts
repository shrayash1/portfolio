import { expect, it } from "vitest";
import * as THREE from "three";
import { inCone, lineOfSight, sees, visionFan, rayToBoxes, inHideout, CONE_RANGE, FAN_RAYS } from "./vision";
import { Wanted, HIDE_TIME, escapeTime } from "./wanted";

const wall = new THREE.Box3(new THREE.Vector3(-5, 0, -12), new THREE.Vector3(5, 8, -10)); // a building 10-12 m ahead (-z)
const eye = { x: 0, z: 0, yaw: 0 }; // looking toward -z

it("the cone: 60° wide, 35 m long, ahead only", () => {
  expect(inCone(eye, 0, -20)).toBe(true);
  expect(inCone(eye, 0, -36)).toBe(false); // too far
  expect(inCone(eye, 10, -10)).toBe(false); // 45° off: outside a 60° cone
  expect(inCone(eye, 5, -10)).toBe(true); // 26.6° off: inside
  expect(inCone(eye, 0, 10)).toBe(false); // behind
});

it("buildings block the view; a clear street doesn't", () => {
  expect(lineOfSight(0, 0, 0, -20, [wall])).toBe(false);
  expect(lineOfSight(0, 0, 14, -20, [wall])).toBe(true); // past its corner
  expect(sees(eye, 0, -20, [wall])).toBe(false); expect(sees(eye, 0, -8, [wall])).toBe(true);
  expect(rayToBoxes(0, 0, 0, -1, [wall])).toBeCloseTo(10);
  const low = new THREE.Box3(new THREE.Vector3(-5, 0, -6), new THREE.Vector3(5, 1, -5)); expect(lineOfSight(0, 0, 0, -20, [low])).toBe(true); // a bench doesn't
});

it("the fan stops at the wall straight ahead and runs the full 35 m where it's clear", () => {
  const f = visionFan(eye, [wall]);
  expect(f).toHaveLength(FAN_RAYS + 2); expect(f[0]).toEqual([0, 0]);
  const mid = f[1 + FAN_RAYS / 2]; expect(Math.hypot(mid[0], mid[1])).toBeCloseTo(10, 1);
  const edge = f[1]; expect(Math.hypot(edge[0], edge[1])).toBeCloseTo(CONE_RANGE, 1);
});

it("the search: out of every cone for 8 s (+4 per star) clears the stars; seen again restarts it; a hideout clears them in 3 s; a car swap drops one", () => {
  const w = new Wanted(); w.add("offence"); expect(w.stars).toBe(1);
  let out = null, t = 0; for (; t < 20 && !out; t += 0.1) out = w.step(0.1, false);
  expect(out).toBe("escaped"); expect(t).toBeCloseTo(escapeTime(1), 0);
  const h = new Wanted(); for (let k = 0; k < 6; k++) h.add("police"); expect(h.stars).toBe(5);
  h.step(2, false, true); expect(h.stars).toBe(5); h.step(0.5, true, true); h.step(2.9, false, true); expect(h.stars).toBe(5); // seen: the hiding starts over
  expect(h.step(0.2, false, true)).toBe("escaped"); expect(HIDE_TIME).toBe(3);
  const d = new Wanted(); for (let k = 0; k < 3; k++) d.add("police"); const s0 = d.stars; d.dropStar(); expect(d.stars).toBe(s0 - 1);
  expect(inHideout([{ x: 0, z: 0, r: 5, name: "alley" }], 3, 3)?.name).toBe("alley"); expect(inHideout([{ x: 0, z: 0, r: 5, name: "alley" }], 6, 0)).toBeNull();
});
