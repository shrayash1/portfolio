import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { Reaction, inPunchCone, makeReactable, reactNpc, stepReactable, STAGGER_T, REACT_COOLDOWN } from "./reactions";
import { Jump, JUMP_V, JUMP_G } from "./jump";
import { Stamina } from "./stamina";

const run = (r: Reaction, secs: number, dt = 1 / 60) => { let last = r.step(0); for (let t = 0; t < secs; t += dt) last = r.step(dt); return last; };

describe("Reaction", () => {
  it("staggers back, returns to its spot, then cools down", () => {
    const r = new Reaction();
    expect(r.start("stagger", 1, 0)).toBe(true);
    const mid = run(r, STAGGER_T / 2);
    expect(mid.dx).toBeGreaterThan(0.2); expect(mid.tilt).toBeGreaterThan(0.2);
    const end = run(r, STAGGER_T);
    expect(r.active).toBe(false); expect(end.dx).toBeCloseTo(0, 1);
    expect(r.start("stagger", 1, 0)).toBe(false); // cooling down
    run(r, REACT_COOLDOWN + 0.1);
    expect(r.start("stagger", 1, 0)).toBe(true);
  });
  it("ignores a second hit while reacting", () => { const r = new Reaction(); r.start("stagger", 0, 1); expect(r.start("knockdown", 0, 1)).toBe(false); });
  it("knockdown falls, lies, gets up", () => {
    const r = new Reaction(); r.start("knockdown", 0, -1);
    expect(run(r, 0.8).tilt).toBeCloseTo(1.45, 1); // lying
    expect(run(r, 3).tilt).toBeCloseTo(0, 1); expect(r.active).toBe(false);
  });
  it("reactNpc pushes away from the hitter and keeps a mover's own steps", () => {
    const root = new THREE.Group(); root.position.set(0, 0, -1);
    const n = makeReactable(root);
    expect(reactNpc(n, { kind: "stagger", from: new THREE.Vector3(0, 0, 0) })).toBe(true);
    for (let i = 0; i < 20; i++) stepReactable(n, 1 / 60);
    expect(root.position.z).toBeLessThan(-1.1); // pushed to -z, away from the player
    for (let i = 0; i < 200; i++) stepReactable(n, 1 / 60);
    expect(root.position.z).toBeCloseTo(-1, 1); expect(root.rotation.x).toBeCloseTo(0, 3);
  });
  it("a sitter (still) only leans", () => {
    const root = new THREE.Group(); const n = makeReactable(root, true);
    reactNpc(n, { kind: "stagger", from: new THREE.Vector3(0, 0, 5) });
    for (let i = 0; i < 20; i++) stepReactable(n, 1 / 60);
    expect(root.position.length()).toBe(0);
  });
});

describe("punch cone", () => {
  it("hits in front within 1.4 m, not behind, beside, or far", () => {
    expect(inPunchCone(0, 0, 0, 0, -1)).toBe(true); // yaw 0 faces -z
    expect(inPunchCone(0, 0, 0, 0, 1)).toBe(false);
    expect(inPunchCone(0, 0, 0, 1.2, 0)).toBe(false);
    expect(inPunchCone(0, 0, 0, 0, -1.6)).toBe(false);
    expect(inPunchCone(0, 0, Math.PI / 2, -1, 0)).toBe(true); // π/2 faces -x
  });
});

describe("Jump", () => {
  it("rises to v²/2g, lands once, and can't double jump", () => {
    const j = new Jump(); expect(j.start()).toBe(true); expect(j.start()).toBe(false);
    let apex = 0, landed = 0, t = 0;
    while (j.air && t < 3) { if (j.step(1 / 120)) landed++; apex = Math.max(apex, j.y); t += 1 / 120; }
    expect(apex).toBeCloseTo((JUMP_V * JUMP_V) / (2 * JUMP_G), 1);
    expect(landed).toBe(1); expect(j.y).toBe(0); expect(t).toBeCloseTo((2 * JUMP_V) / JUMP_G, 1);
  });
});

describe("Stamina.spend", () => {
  it("costs a little, refuses when tired", () => {
    const s = new Stamina(); expect(s.spend(0.08)).toBe(true); expect(s.v).toBeCloseTo(0.92);
    s.tired = true; expect(s.spend(0.08)).toBe(false);
  });
});

it("a car hit hands off as a knockdown (fall, lie, get up) pushed away from the car, once", async () => {
  const THREE = await import("three"); const { makeReactable, reactNpc, stepReactable } = await import("./reactions");
  const n = makeReactable(new THREE.Group()); n.root.position.set(2, 0, 0);
  expect(reactNpc(n, { kind: "knockdown", from: new THREE.Vector3(0, 0, 0) })).toBe(true); expect(n.rx.phase).toBe("fall");
  expect(reactNpc(n, { kind: "knockdown", from: new THREE.Vector3(0, 0, 0) })).toBe(false); // busy: not chained
  for (let t = 0; t < 0.9; t += 1 / 60) stepReactable(n, 1 / 60);
  expect(n.root.position.x).toBeGreaterThan(2.5); expect(n.root.rotation.x).toBeGreaterThan(1);
  for (let t = 0; t < 2; t += 1 / 60) stepReactable(n, 1 / 60);
  expect(n.rx.active).toBe(false); expect(n.root.rotation.x).toBeCloseTo(0);
});
