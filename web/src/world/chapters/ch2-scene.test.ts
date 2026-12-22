// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { buildCampus, CAMPUS_FURNITURE, FINDS, SCREEN, EXPO, WALL_S } from "./ch2-scene";

// jsdom has no 2D canvas: a context whose every call is a no-op is enough to build the scene's geometry
const noop: unknown = new Proxy(() => noop, { get: (_t, k) => (k === "canvas" ? document.createElement("canvas") : noop), apply: () => noop });
vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => noop as CanvasRenderingContext2D);

const scene = new THREE.Scene(), campus = buildCampus(scene), meshes: THREE.Mesh[] = [];
scene.traverse((o) => { if ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints) meshes.push(o as THREE.Mesh); });
const onCampus = meshes.filter((m) => { m.geometry.computeBoundingSphere(); return Math.abs(m.geometry.boundingSphere!.center.x) < 200; }); // not the falls, off-map

it("the campus with the expo, court, canteen and library is still a few merged meshes (draw-call budget)", () => {
  for (const m of meshes) expect(m.geometry?.getAttribute("position")?.count, "every bucket merged").toBeGreaterThan(0);
  expect(onCampus.length).toBeLessThanOrEqual(34); // 19 before the expansion: +3 (signs, screens, glints); the brick campus: +6 (bricks, tiles, paving, two ridges, the NCIT board); the classroom and the hall: +4 (board, slide, two signs)
  expect(onCampus.filter((m) => m.castShadow).length).toBeLessThanOrEqual(10); // (the bricks and the tiles: two more; phones draw no shadows)
  // the new signs, posters and screens: one atlas, two meshes (lit, glowing), neither casting; the glints are one Points
  const signs = scene.getObjectByName("ch2-signs") as THREE.Mesh, screens = scene.getObjectByName("ch2-screens") as THREE.Mesh;
  expect(signs.material).not.toBe(screens.material);
  expect((signs.material as THREE.MeshStandardMaterial).map).toBe((screens.material as THREE.MeshBasicMaterial).map);
  expect(signs.castShadow || screens.castShadow).toBe(false);
  expect(signs.geometry.getAttribute("position").count / 4).toBe(9); // the banner, 4 stall boards, the notices, 2 signs, the menu
  expect(screens.geometry.getAttribute("position").count / 4).toBe(2); // the big screen, your demo
  expect(() => campus.update(3)).not.toThrow();
});

it("the big screen faces the tent's entrance, inside the tent", () => {
  const screens = scene.getObjectByName("ch2-screens") as THREE.Mesh, n = screens.geometry.getAttribute("normal"), p = screens.geometry.getAttribute("position");
  const big = [4, 5, 6, 7].map((i) => new THREE.Vector3().fromBufferAttribute(p, i));
  const centre = big.reduce((a, v) => a.add(v), new THREE.Vector3()).divideScalar(4);
  expect(centre.distanceTo(new THREE.Vector3(...SCREEN))).toBeLessThan(0.1);
  expect(n.getZ(4)).toBeCloseTo(-1); // (after your demo) toward the entrance (-z)
  expect(SCREEN[0] > EXPO.x0 && SCREEN[0] < EXPO.x1 && SCREEN[2] > EXPO.z0 && SCREEN[2] < EXPO.z1).toBe(true);
});

it("a glint over each find until it is found", () => {
  const glints = scene.getObjectByName("ch2-glints") as THREE.Points, pos = glints.geometry.getAttribute("position");
  expect(pos.count).toBe(Object.keys(FINDS).length);
  expect(Array.from({ length: pos.count }, (_, i) => pos.getY(i)).every((y) => y > 0)).toBe(true);
  campus.setFound(["cat", "usb"]);
  const ks = Object.keys(FINDS);
  for (const [i, k] of ks.entries()) expect(pos.getY(i) < 0, k).toBe(k === "cat" || k === "usb");
});

it("the new furniture boxes stand inside the compound and on the ground", () => {
  for (const b of CAMPUS_FURNITURE) {
    expect(b.min.y).toBeGreaterThanOrEqual(0);
    expect(b.min.x).toBeGreaterThan(-14.7); expect(b.max.x).toBeLessThan(14.7);
    expect(b.min.z).toBeGreaterThan(0); expect(b.max.z).toBeLessThan(WALL_S);
  }
});
