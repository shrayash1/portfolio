// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { buildTrip, kanchH, tsomgoH, TRIP_KEYS } from "./ch2-trip";
import { TRIP } from "./ch2-film";

// jsdom has no 2D canvas: a context whose every call is a no-op is enough to build the sets' geometry
const noop: unknown = new Proxy(() => noop, { get: (_t, k) => (k === "canvas" ? document.createElement("canvas") : noop), apply: () => noop });
vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => noop as CanvasRenderingContext2D);

const trip = buildTrip();
const drawables = (o: THREE.Object3D) => { const out: THREE.Object3D[] = []; o.traverse((x) => { if ((x as THREE.Mesh).isMesh || (x as THREE.Points).isPoints || (x as THREE.Sprite).isSprite) out.push(x); }); return out; };

it("four lean sets, all hidden until their shot (draw calls per shot)", () => {
  for (const k of TRIP_KEYS) {
    const r = trip.roots[k], d = drawables(r);
    expect(r.visible, k).toBe(false);
    expect(d.length, k).toBeLessThanOrEqual(20);
    expect(d.filter((m) => (m as THREE.Mesh).castShadow).length, k).toBeLessThanOrEqual(8);
    for (const m of d) expect((m as THREE.Mesh).geometry?.getAttribute("position")?.count, k).toBeGreaterThan(0);
  }
});

it("each shot is far from the others and from the campus; the Tsomgo camera stays above the ground", () => {
  const centres = TRIP.map((v) => new THREE.Vector3(...((v.shots!.map((s) => s.cam).find(Array.isArray) as [number, number, number][])[0])));
  for (let i = 1; i < centres.length; i++) expect(centres[i].z - centres[i - 1].z).toBeGreaterThan(500);
  for (const [x, y, z] of TRIP[0].shots![0].cam as [number, number, number][]) expect(y).toBeGreaterThan(tsomgoH(x, z) + 1.2);
});

it("Kanchenjunga is a broad massif with several summits, not a cone", () => {
  const z = 2800 + 820, xs = Array.from({ length: 401 }, (_, i) => -900 + i * 4.5), hs = xs.map((x) => kanchH(x, z));
  const above = xs.filter((_, i) => hs[i] > -33); // above the sea of clouds
  expect(above[above.length - 1] - above[0]).toBeGreaterThan(1000);
  const top = Math.max(...hs);
  expect(top / (above[above.length - 1] - above[0])).toBeLessThan(0.35);
  let summits = 0;
  for (let i = 3; i < hs.length - 3; i++) if (hs[i] > 120 && hs[i] === Math.max(...hs.slice(i - 3, i + 4)) && hs[i] - Math.min(...hs.slice(Math.max(0, i - 25), i + 26)) > 25) summits++;
  expect(summits).toBeGreaterThanOrEqual(3);
});

it("the ropeway cabins glide and the toy train runs round the loop during their shots", () => {
  const cabin = trip.roots.tsomgo.children.filter((o) => (o as THREE.Mesh).isMesh).at(-1)!; // the cabins go in after the merged set
  trip.place("tsomgo", 0); const a = cabin.position.clone();
  trip.place("tsomgo", 1); expect(cabin.position.distanceTo(a)).toBeGreaterThan(5);
  const meshes = trip.roots.batasia.children.filter((o) => (o as THREE.Mesh).isMesh).slice(-3);
  trip.place("batasia", 0); const b = meshes.map((m) => m.position.clone());
  trip.place("batasia", 1);
  meshes.forEach((m, i) => { expect(m.position.distanceTo(b[i])).toBeGreaterThan(5); expect(Math.hypot(m.position.x - 0, m.position.z - 2240)).toBeCloseTo(20, 1); });
});
