// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { buildStudio, BILLBOARD, OFFICE, STREET_WINDOWS, DOOR_Z, FRONT_W } from "./ch3-scene";

// jsdom has no 2D canvas: a context whose every call is a no-op is enough to build the scene's geometry
const noop: unknown = new Proxy(() => noop, { get: (_t, k) => (k === "canvas" ? document.createElement("canvas") : noop), apply: () => noop });
vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => noop as CanvasRenderingContext2D);

it("the studio and the street build into a few merged meshes (draw-call budget)", () => {
  const scene = new THREE.Scene();
  const s = buildStudio(scene);
  const drawn: THREE.Mesh[] = [];
  scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) drawn.push(o as THREE.Mesh); });
  for (const m of drawn) expect(m.geometry?.getAttribute("position")?.count, "every bucket merged").toBeGreaterThan(0);
  expect(drawn.length).toBeLessThanOrEqual(29); // the sun lying on the carpet, the light on the pavement, the door that opens (2), the sign's lamps, the lit rooms; ~16 merged buckets + a handful of boards and the LEDs
  const casters = drawn.filter((m) => m.castShadow).length;
  expect(casters).toBeLessThanOrEqual(6); // drawn again in the shadow pass
  // the billboard board is there, and it brightens at dusk
  const board = drawn.find((m) => Math.abs(m.position.x - (BILLBOARD.x - 0.02)) < 1e-6 && m.position.y === BILLBOARD.y)!;
  const mat = board.material as THREE.MeshStandardMaterial;
  s.setLamps(0); const day = mat.emissiveIntensity;
  s.setLamps(1); expect(mat.emissiveIntensity).toBeGreaterThan(day * 3);
  expect(() => s.update(1.5)).not.toThrow();
});

const studio = () => {
  const scene = new THREE.Scene(), s = buildStudio(scene), meshes: THREE.Mesh[] = [];
  scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  return { scene, s, meshes };
};

it("V6: the office's street windows and glass door look out onto the real street", () => {
  const { meshes } = studio(), ix1 = OFFICE.x + OFFICE.w / 2, rc = new THREE.Raycaster();
  const solid = meshes.filter((m) => !(m.material as THREE.Material).transparent && m.name !== "dusk-sky");
  const first = (y: number, z: number) => { rc.set(new THREE.Vector3(ix1 - 2, y, z), new THREE.Vector3(1, 0, 0)); return rc.intersectObjects(solid, false)[0]; };
  for (const { z, w } of [...STREET_WINDOWS, { z: DOOR_Z, w: 1.6 }]) {
    const h = first(1.6, z + w / 4);
    expect(h, `window at z ${z}`).toBeDefined();
    expect(h.point.x, `window at z ${z}: the view reaches past the pavement`).toBeGreaterThan(FRONT_W + 1);
  }
  expect(first(0.4, STREET_WINDOWS[1].z + 0.5).point.x).toBeLessThan(ix1 + 0.5); // below the sill: wall
  const glass = meshes.filter((m) => (m.material as THREE.Material).transparent);
  expect(glass.length).toBeGreaterThan(0); // there is glass in them
});

it("V5: at dusk a sky dome with a warm horizon and a deep blue zenith covers the grey sky", () => {
  const { s, meshes } = studio(), dome = meshes.find((m) => m.name === "dusk-sky")!;
  s.setLamps(0); expect(dome.visible).toBe(false);
  s.setLamps(1); expect(dome.visible).toBe(true);
  const u = (dome.material as THREE.ShaderMaterial).uniforms;
  expect(u.cH.value.r).toBeGreaterThan(u.cH.value.b * 2); // orange near the horizon
  expect(u.cZ.value.b).toBeGreaterThan(u.cZ.value.r * 1.5); // deep blue overhead
});

it("V7: lit windows show warm interiors from an atlas, never blown-out white at dusk", () => {
  const { s, meshes } = studio();
  const win = meshes.map((m) => m.material as THREE.MeshStandardMaterial).find((m) => m.emissiveMap && m.name === "win")!;
  expect(win).toBeDefined();
  s.setLamps(1);
  expect(win.emissiveIntensity).toBeLessThanOrEqual(1);
  expect(win.emissive.getHex()).toBe(0xffffff); // the colour comes from the painted interiors
});
