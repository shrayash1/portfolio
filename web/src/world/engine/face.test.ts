import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { SHAPES, letterAt, makeFace, mouthFor, sayTime } from "./face";

const head = () => { const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()); m.morphTargetDictionary = Object.fromEntries(SHAPES.map((s, i) => [s, i])); m.morphTargetInfluences = SHAPES.map(() => 0); const g = new THREE.Group(); g.add(m); return { g, w: m.morphTargetInfluences, at: (s: (typeof SHAPES)[number]) => m.morphTargetInfluences![SHAPES.indexOf(s)] }; };

describe("face", () => {
  it("has nothing to move on a model without facial shapes", () => expect(makeFace(new THREE.Group())).toBeNull());
  it("reads a line letter by letter, rests at the comma, and stops when it is over", () => {
    expect(letterAt("Ab, c", 0.01)).toBe("A"); expect(letterAt("Ab, c", 0.2)).toBe(""); expect(letterAt("Ab, c", 9)).toBe("");
    expect(sayTime("Hello, you.")).toBeGreaterThan(sayTime("Hello you"));
    expect(mouthFor("a").open!).toBeGreaterThan(mouthFor("m").open ?? 0);
  });
  it("blinks by itself, opens the mouth only while talking, and every weight stays 0..1", () => {
    const h = head(), f = makeFace(h.g, () => 0.5)!; let shut = 0, open = 0, quiet = 0;
    for (let i = 0; i < 360; i++) { f.update(1 / 60); shut = Math.max(shut, h.at("blink")); quiet = Math.max(quiet, h.at("open")); }
    f.say("Mama and papa are away."); expect(f.saying()).toBe(true);
    for (let i = 0; i < 90; i++) { f.update(1 / 60); open = Math.max(open, h.at("open")); for (const w of h.w) { expect(w).toBeGreaterThanOrEqual(0); expect(w).toBeLessThanOrEqual(1); } }
    expect(shut).toBeGreaterThan(0.9); expect(quiet).toBeLessThan(0.05); expect(open).toBeGreaterThan(0.25);
    f.say(null); for (let i = 0; i < 60; i++) f.update(1 / 60); expect(h.at("open")).toBeLessThan(0.05); expect(f.saying()).toBe(false);
  });
});
