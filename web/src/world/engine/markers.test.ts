import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { pickTarget, markerShown, edgePoint, MARKER_NEAR } from "./markers";
import { Objectives } from "../story/objectives";
import { chapter1 } from "../chapters/ch1";
import { chapter2 } from "../chapters/ch2";
import { chapter3 } from "../chapters/ch3";
import { chapter4 } from "../chapters/ch4";
import { chapterBreak } from "../chapters/ch-break";
import { chapter6 } from "../chapters/ch6";
import type { Objective } from "../story/types";

const resolveIn = (pos: Record<string, [number, number, number]>) => (t: Objective["target"]) =>
  t === undefined ? null : typeof t === "string" ? (pos[t] ? new THREE.Vector3(...pos[t]) : null) : new THREE.Vector3(...t);

describe("which target the marker points at", () => {
  const list: Objective[] = [
    { id: "a", text: "A", target: "pa" },
    { id: "g1", text: "G", group: "g", target: "p1" }, { id: "g2", text: "G", group: "g", target: "p2" }, { id: "g3", text: "G", group: "g", target: [30, 0, 0] },
    { id: "z", text: "Z", target: [0, 0, -50] },
  ];
  const resolve = resolveIn({ pa: [5, 0, 0], p1: [-20, 0, 0], p2: [10, 0, 0] });

  it("the active objective's target; for a group, the nearest remaining one; then the next objective", () => {
    const o = new Objectives(list), me = new THREE.Vector3(0, 0, 0);
    expect(pickTarget(o, list, resolve, me)!.toArray()).toEqual([5, 0, 0]);
    o.complete("a");
    expect(pickTarget(o, list, resolve, me)!.toArray()).toEqual([10, 0, 0]); // p2 is nearest
    o.complete("g2");
    expect(pickTarget(o, list, resolve, new THREE.Vector3(25, 0, 0))!.toArray()).toEqual([30, 0, 0]); // from over here, g3
    expect(pickTarget(o, list, resolve, new THREE.Vector3(-25, 0, 0))!.toArray()).toEqual([-20, 0, 0]);
    o.complete("g1"); o.complete("g3");
    expect(pickTarget(o, list, resolve, me)!.toArray()).toEqual([0, 0, -50]);
    o.complete("z");
    expect(pickTarget(o, list, resolve, me)).toBeNull(); // all done: no marker
  });

  it("a chapter may point somewhere else for an objective (e.g. the next checkpoint on the climb)", () => {
    const o = new Objectives(list);
    expect(pickTarget(o, list, resolve, new THREE.Vector3(), (id) => (id === "a" ? [1, 2, 3] : undefined))!.toArray()).toEqual([1, 2, 3]);
  });
});

describe("when the marker shows", () => {
  it("hidden near the target (the prompt takes over), in a cutscene, a moment, a dialogue or the mini game, or when turned off", () => {
    expect(markerShown({ dist: 10, busy: false, enabled: true })).toBe(true);
    expect(markerShown({ dist: MARKER_NEAR - 0.1, busy: false, enabled: true })).toBe(false);
    expect(MARKER_NEAR).toBeCloseTo(2.5);
    expect(markerShown({ dist: 10, busy: true, enabled: true })).toBe(false);
    expect(markerShown({ dist: 10, busy: false, enabled: false })).toBe(false);
  });
});

describe("the edge arrow", () => {
  const W = 800, H = 600, M = { top: 130, right: 24, bottom: 90, left: 24 };
  it("on screen: no arrow, the marker's own spot", () => {
    const p = edgePoint(0.5, 0.2, false, W, H, M);
    expect(p.onScreen).toBe(true);
    expect([p.x, p.y]).toEqual([600, 240]);
  });
  it("off screen or behind: clamped to the border inside the HUD margins, pointing the right way", () => {
    for (let a = 0; a < Math.PI * 2; a += 0.3) for (const behind of [false, true]) {
      const nx = Math.cos(a) * 3, ny = Math.sin(a) * 3, p = edgePoint(nx, ny, behind, W, H, M);
      expect(p.onScreen).toBe(false);
      expect(p.x).toBeGreaterThanOrEqual(M.left - 1e-6); expect(p.x).toBeLessThanOrEqual(W - M.right + 1e-6);
      expect(p.y).toBeGreaterThanOrEqual(M.top - 1e-6); expect(p.y).toBeLessThanOrEqual(H - M.bottom + 1e-6);
      const sx = behind ? -nx : nx, sy = behind ? -ny : ny; // behind you: mirrored
      expect(Math.cos(p.angle) * sx + Math.sin(p.angle) * -sy).toBeGreaterThan(0); // screen y is down
    }
  });
  it("straight behind (no direction on screen) points down", () => {
    const p = edgePoint(0, 0, true, W, H, M);
    expect(p.y).toBeCloseTo(H - M.bottom);
  });
});

describe("every chapter's objectives have a target", () => {
  for (const ch of [chapter1, chapter2, chapter3, chapter4, chapterBreak, chapter6]) {
    it(`chapter ${ch.id}`, () => {
      const ids = new Set(ch.interactables.map((i) => i.id));
      for (const o of ch.objectives) {
        expect(o.target, `${o.id}`).toBeDefined();
        if (typeof o.target === "string") expect(ids.has(o.target), `${o.id} → ${o.target}`).toBe(true);
      }
    });
  }
});
