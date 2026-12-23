// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { buildRoom, OFFICE, WINDOWS, WALL_Z } from "./ch4-scene";

// jsdom has no 2D canvas: a context whose every call is a no-op is enough to build the scene's geometry
const texts: string[] = []; // every string the canvases draw
const fillText = (t: string) => { texts.push(t); };
const noop: unknown = new Proxy(() => noop, { get: (_t, k) => (k === "canvas" ? document.createElement("canvas") : k === "fillText" || k === "strokeText" ? fillText : noop), apply: () => noop });
vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => noop as CanvasRenderingContext2D);

const build = () => {
  const scene = new THREE.Scene(), r = buildRoom(scene), meshes: THREE.Mesh[] = [], sprites: THREE.Sprite[] = [];
  scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); if ((o as THREE.Sprite).isSprite) sprites.push(o as THREE.Sprite); });
  return { scene, r, meshes, sprites };
};

it("the team room and Gairidhara build into a few merged meshes (draw-call budget)", () => {
  const { meshes, r } = build();
  for (const m of meshes) expect(m.geometry?.getAttribute("position")?.count, "every bucket merged").toBeGreaterThan(0);
  expect(meshes.length).toBeLessThanOrEqual(22); // (with the door that opens, the pools of light on the wall and the interns' live screens)
  expect(meshes.filter((m) => m.castShadow).length).toBeLessThanOrEqual(6);
  expect(() => r.update(1.2)).not.toThrow();
});

it("the poster wall starts empty and fills frame by frame, in one draw call", () => {
  const { meshes, r } = build();
  const wall = meshes.find((m) => m.name === "posters")!;
  expect(wall).toBeDefined();
  expect(wall.geometry.drawRange.count).toBe(0);
  r.setPosters(3); expect(wall.geometry.drawRange.count).toBe(18);
  r.setPosters(7); expect(wall.geometry.drawRange.count).toBe(42);
  const pos = wall.geometry.getAttribute("position");
  for (let i = 0; i < pos.count; i++) expect(Math.abs(pos.getZ(i) - WALL_Z)).toBeLessThan(0.1); // on the long wall
  // the frames go in the order they are revealed
  const cx = (k: number) => { let s = 0; for (let i = 0; i < 6; i++) s += pos.getX(k * 6 + i); return s / 6; };
  for (let k = 1; k < 7; k++) expect(cx(k)).toBeLessThan(cx(k - 1)); // seen from the room (+z), that is left to right
});

it("each intern has a ? bubble that goes once helped", () => {
  const { sprites, r } = build();
  expect(sprites).toHaveLength(3);
  expect(sprites.every((s) => s.visible)).toBe(true);
  r.helped(1);
  expect(sprites.filter((s) => s.visible)).toHaveLength(2);
  expect(sprites.every((s) => !s.castShadow)).toBe(true);
});

it("the windows are real: from inside you see the street, the houses and the sky of Gairidhara", () => {
  const { meshes } = build(), iz0 = OFFICE.z - OFFICE.d / 2, rc = new THREE.Raycaster();
  const solid = meshes.filter((m) => !(m.material as THREE.Material).transparent);
  for (const { x, w } of WINDOWS) {
    rc.set(new THREE.Vector3(x + w / 4, 1.7, iz0 + 1.5), new THREE.Vector3(0, 0, -1));
    const h = rc.intersectObjects(solid, false)[0];
    expect(h?.point.z, `window at x ${x}`).toBeLessThan(iz0 - 3); // past our own yard wall: the houses across the lane
  }
  rc.set(new THREE.Vector3(WINDOWS[0].x, 0.4, iz0 + 1.5), new THREE.Vector3(0, 0, -1));
  expect(rc.intersectObjects(solid, false)[0].point.z).toBeGreaterThan(iz0 - 0.5); // below the sill: wall
  expect(meshes.some((m) => (m.material as THREE.Material).transparent)).toBe(true); // glass
});

it("the workplace is ChimpVine, a Danson company: the office sign and the poster credits", () => {
  texts.length = 0;
  build();
  expect(texts).toContain("CHIMPVINE");
  expect(texts.some((t) => /A Danson company/.test(t))).toBe(true);
  expect(texts.filter((t) => t === "CHIMPVINE").length).toBeGreaterThanOrEqual(8); // the sign and the seven poster footers
  expect(texts.some((t) => /DANSON SOLUTIONS/i.test(t))).toBe(false);
});
