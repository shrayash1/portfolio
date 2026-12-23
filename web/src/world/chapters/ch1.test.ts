import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
const pending = vi.hoisted(() => [] as ((d: { root: unknown; update(dt: number): void }) => void)[]);
vi.mock("./ch1-street", async (orig) => ({ ...(await orig<typeof import("./ch1-street")>()), buildStreet: () => ({ colliders: [], glass: {}, bulb: {}, updateFlags() {} }) }));
vi.mock("../engine/characters", () => ({ loadCreature: () => new Promise((r) => pending.push(r)), loadAvatarActor: () => new Promise(() => {}) }));
import { chapter1 } from "./ch1";

describe("chapter 1", () => {
  it("is golden hour with the objectives (the bicycle optional)", () => {
    expect(chapter1.time).toBe("golden");
    expect(chapter1.objectives.map((o) => { const { target, icon, ...rest } = o; void target; void icon; return rest; })).toEqual([
      { id: "walk-to-school", text: "Walk to school" },
      { id: "cyber-cafe", text: "Optional: the cyber café is open early today", optional: true },
      { id: "scooter", text: "Optional: take any bicycle for a spin", optional: true },
    ]);
  });

  it("has the three talk spots, the dog to pet, the scooter and the auto thoughts", () => {
    expect(chapter1.interactables.filter((i) => !i.auto).map((i) => i.id)).toEqual(["tea-shop", "cyber-cafe", "school-gate", "scooter", "dog"]);
    expect(chapter1.interactables.filter((i) => i.auto).every((i) => i.thought)).toBe(true);
    expect(chapter1.interactables.find((i) => i.id === "t-spawn")?.thought).toContain("Golden light");
    const gate = chapter1.interactables.find((i) => i.id === "school-gate")!;
    expect(gate.position).toEqual([0, 0.01, -62]);
    expect(gate.dialogue).toHaveLength(4);
    expect(chapter1.interactables.find((i) => i.id === "cyber-cafe")?.radius).toBeGreaterThanOrEqual(4.5);
    const tea = chapter1.interactables.find((i) => i.id === "tea-shop")!;
    expect(tea.dialogue?.[0].who).toBe("Tea-shop owner");
    expect(tea.dialogue?.[0].text).toContain("Running late again?");
  });

  it("the school gate completes walk-to-school", () => {
    expect(chapter1.interactables.find((i) => i.id === "school-gate")?.completes).toBe("walk-to-school");
  });

  it("places eight different CC0 Mesh2Motion people", () => {
    expect(chapter1.npcs).toHaveLength(8);
    expect(chapter1.npcs.filter((n) => n.motion === "walk")).toHaveLength(4);
    expect(chapter1.npcs.map((n) => n.motion).sort()).toEqual(["idle", "idle", "idle", "talk", "walk", "walk", "walk", "walk"]);
    expect(new Set(chapter1.npcs.map((n) => n.url))).toEqual(new Set(["male-32", "male-15", "female-08", "male-10", "male-05", "female-31", "male-06", "female-09"].map((n) => `journey/npcs/${n}.glb`)));
  });

  it("walks on the sidewalks and the road", () => {
    expect(chapter1.groundY?.(4, 0)).toBe(0.16);
    expect(chapter1.groundY?.(0.8, 0)).toBe(0.01);
    const b = chapter1.bounds;
    expect([b.minX, b.maxX, b.minZ, b.maxZ].map((v) => Math.round(v * 100) / 100)).toEqual([-4.2, 4.2, -62, 14]);
    expect(chapter1.spawn.toArray()).toEqual([0.8, 0.16, 8]);
  });
});

it("M2: a dog still loading from an earlier visit never joins the new one", async () => {
  const s1 = new THREE.Scene(), s2 = new THREE.Scene();
  const b1 = chapter1.build(s1), b2 = chapter1.build(s2);
  const old = { root: new THREE.Group(), update: vi.fn() }, neu = { root: new THREE.Group(), update: vi.fn() };
  pending[pending.length - 1](neu); pending[pending.length - 2](old); // the old load finishes last
  await b1; await b2;
  chapter1.update!(0, 0.1);
  expect(old.update).not.toHaveBeenCalled();
  expect(neu.update).toHaveBeenCalled();
  expect(s1.children.includes(old.root as THREE.Object3D) || s2.children.includes(old.root as THREE.Object3D)).toBe(false);
});
