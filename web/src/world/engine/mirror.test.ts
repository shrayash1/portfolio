import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { lakeMirror, sortLayers } from "./mirror";

const named = (name: string, ...kids: THREE.Object3D[]) => { const o = new THREE.Mesh(); o.name = name; if (kids.length) o.add(...kids); return o; };
describe("the pond's reflection", () => {
  it("bakes the town, mirrors what moves (and the trees by the water) live, leaves the small things out, and lights both", () => {
    const wall = named("strip-brick"), eye = named("AvatarEyelashes"), shirt = named("outfit_top"), me = named("AuxScene", eye, shirt), ducks = named("drakes"), tree = named("nature-tree-bark"), grass = named("nature-grass-grass"), sun = new THREE.DirectionalLight(), all = new THREE.Group().add(wall, me, ducks, tree, grass, sun);
    sortLayers(all); const on = (o: THREE.Object3D) => [0, 1, 2, 3].filter((n) => o.layers.isEnabled(n));
    expect([wall, grass, shirt, ducks, tree, eye].map(on)).toEqual([[0], [1], [2], [2], [2], [3]]); expect(on(sun)).toEqual([0, 1, 2, 3]);
  });
  it("in play it is there only on foot near the shore, coming in softly; a scene keeps it wherever you are", () => {
    const m = lakeMirror({ x: 0, z: 0, rx: 10, rz: 5, y: 0, pond: true }), k = () => (m.mesh.material as THREE.ShaderMaterial).uniforms.k.value;
    m.near(100, 0); expect(m.mesh.visible).toBe(false); m.near(32, 0); expect(m.mesh.visible).toBe(true); expect(k()).toBeCloseTo(0.5); m.near(0, 0); expect(k()).toBe(1);
    m.near(0, 0, true); expect(m.mesh.visible).toBe(false); m.on(true); m.near(100, 0, true); expect(m.mesh.visible).toBe(true); m.on(false); expect(m.mesh.visible).toBe(false);
  });
});
