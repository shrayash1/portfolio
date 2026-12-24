import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { canvasTexture } from "./kit";
import { little } from "./later";

const scene = () => {
  const s = new THREE.Scene(), room = new THREE.Group(); room.visible = false; s.add(room);
  const mesh = (p: THREE.Object3D, x: number) => { const t = new THREE.Texture(); t.version = 1; const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map: t })); m.position.x = x; p.add(m); return m; };
  const near = mesh(s, 2), far = mesh(s, 90), next = mesh(room, 5); s.updateMatrixWorld(true); return { s, room, near, far, next };
};
const chip = (seen: string[], names: Map<unknown, string>) => ({
  properties: { get: () => ({}) }, initTexture: (t: unknown) => seen.push("picture " + names.get(t)), render: (s: THREE.Scene) => s.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.layers.mask) seen.push("shape " + names.get(o)); }),
  getRenderTarget: () => null, setRenderTarget() {}, getScissor: (v: THREE.Vector4) => v, setScissor() {}, getScissorTest: () => false, setScissorTest() {},
}) as unknown as THREE.WebGLRenderer;

describe("a chapter reaches the graphics chip a little at a time", () => {
  it("one picture a step, the hidden next scene first, then the nearest; nothing left changed", () => {
    const { s, room, near, far, next } = scene(), seen: string[] = [], names = new Map<unknown, string>(), all = { near, far, next };
    for (const [n, m] of Object.entries(all)) { names.set(m, n); names.set((m.material as THREE.MeshStandardMaterial).map, n); }
    const it2 = little(chip(seen, names), s, new THREE.PerspectiveCamera(), () => null);
    it2.next(); expect(seen).toEqual(["picture next"]); it2.next(); expect(seen).toEqual(["picture next", "picture near"]);
    while (!it2.next().done); expect(seen.slice(0, 3)).toEqual(["picture next", "picture near", "picture far"]); expect(seen.slice(3).sort()).toEqual(["shape far", "shape near", "shape next"]);
    expect(room.visible).toBe(false); for (const m of Object.values(all)) { expect(m.layers.mask).toBe(1); expect(m.frustumCulled).toBe(true); }
  });
  it("what was taken away meanwhile is left out", () => { const { s, far } = scene(), seen: string[] = [], names = new Map<unknown, string>([[far, "far"]]); const k = little(chip(seen, names), s, new THREE.PerspectiveCamera(), () => null); k.next(); s.remove(far); while (!k.next().done); expect(seen).not.toContain("shape far"); });
  it("textures are painted in ordinary memory, not on the graphics chip (3 GB in Chapter 8: a phone closed the page)", () => {
    const get = vi.fn(() => ({})), was = globalThis.document; vi.stubGlobal("document", { createElement: () => ({ getContext: get }) });
    try { canvasTexture(8, 8, () => {}); } finally { vi.stubGlobal("document", was); } expect(get).toHaveBeenCalledWith("2d", { willReadFrequently: true });
  });
});
