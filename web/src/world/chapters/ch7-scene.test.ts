// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { buildHall, buildSets, takeoffAt, cruiseAt, landingAt, along, HALL } from "./ch7-scene";

// jsdom has no 2D canvas: a context whose every call is a no-op is enough to build the geometry
const noop: unknown = new Proxy(() => noop, { get: (_t, k) => (k === "canvas" ? document.createElement("canvas") : noop), apply: () => noop });
vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => noop as CanvasRenderingContext2D);

const scene = new THREE.Scene();
buildHall(scene);
const hall = scene.children.filter((o) => (o as THREE.Mesh).isMesh);
const sets = buildSets(scene);
const drawables = (o: THREE.Object3D) => { const out: THREE.Object3D[] = []; o.traverse((x) => { if ((x as THREE.Mesh).isMesh || (x as THREE.Points).isPoints) out.push(x); }); return out; };

it("the hall is a handful of merged meshes and signs (draw calls)", () => {
  expect(hall.length).toBeLessThanOrEqual(17); // (four of them the window's papers, stamp, mark and token: drawn only in their shots)
  for (const m of hall) expect((m as THREE.Mesh).geometry.getAttribute("position").count).toBeGreaterThan(0);
  const box = new THREE.Box3(); for (const m of hall) box.expandByObject(m);
  expect(box.min.x).toBeGreaterThan(HALL.x - HALL.w);
});

it("every goodbye set is hidden until its shot, and lean", () => {
  for (const k of ["home", "tia", "sky", "ocean", "usa"] as const) {
    expect(sets[k].visible, k).toBe(false);
    expect(drawables(sets[k]).length, k).toBeLessThanOrEqual(11);
  }
  expect(sets.plane.visible).toBe(false);
});

it("the plane follows each shot's path, and goes away between", () => {
  sets.placePlane(takeoffAt(6), 6);
  expect(sets.plane.visible).toBe(true);
  expect(sets.plane.position.y).toBeGreaterThan(30);
  expect(sets.plane.rotation.z).toBeGreaterThan(0.1); // nose up
  sets.placePlane(null);
  expect(sets.plane.visible).toBe(false);
});

it("the flight paths: a climb out, a level cruise high over the range, a descent to touchdown", () => {
  expect(takeoffAt(0).y).toBe(0);
  expect(takeoffAt(7).y).toBeGreaterThan(takeoffAt(5).y);
  expect(cruiseAt(0).y).toBe(cruiseAt(10).y);
  expect(cruiseAt(0).y).toBeGreaterThan(350); // above the snows
  expect(landingAt(0).y).toBeGreaterThan(20);
  expect(landingAt(7).y).toBe(0);
  expect(landingAt(8).x).toBeGreaterThan(landingAt(6).x); // rolling out
  expect(along(cruiseAt, 10, [0, 0, 0])).toHaveLength(9);
});

it("a jet model turned any way comes out nose +x, fin at the back", async () => {
  const { airliner, squareJet } = await import("./ch7-scene");
  const finX = (g: THREE.BufferGeometry) => { g.computeBoundingBox(); const p = g.getAttribute("position"), top = g.boundingBox!.max.y - 0.5; let s = 0, n = 0; for (let i = 0; i < p.count; i++) if (p.getY(i) >= top) { s += p.getX(i); n++; } return s / n; };
  const ref = finX(airliner());
  expect(ref).toBeLessThan(0); // the procedural airliner's fin is aft (-x)
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) expect(finX(squareJet(airliner().rotateY(a)))).toBeCloseTo(ref, 1);
});
